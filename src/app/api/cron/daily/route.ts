import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import webpush from 'web-push'
import { buildBackup } from '@/lib/backup'
import { playerTeamIds } from '@/lib/playerTeams'
import { notifyByRoleTeam } from '@/lib/push'
import { isMuted, loadBirthdayPeople, uniquePeople, type BirthdayPerson } from '@/lib/birthdays'
import { ensureAllUnits } from '@/lib/trainingTimes'
import { pruneSurveyData } from '@/lib/surveyData'
import { DEFAULT_PERMS, loadPermMatrix } from '@/lib/permissions'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const BACKUP_BUCKET = 'backups'
const BACKUP_KEEP = 14 // weniger Storage (vorher 30)
const AUDIT_KEEP_DAYS = 730 // Änderungsverläufe ~24 Monate behalten, ältere löschen

// Hält die einzigen echt wachsenden Tabellen (Audit-Logs) klein.
async function pruneAudits(): Promise<Record<string, number>> {
  const cutoff = new Date(Date.now() - AUDIT_KEEP_DAYS * 86_400_000)
  try {
    const [pa, sa] = await Promise.all([
      prisma.playerAudit.deleteMany({ where: { changedAt: { lt: cutoff } } }),
      prisma.scoutingAudit.deleteMany({ where: { changedAt: { lt: cutoff } } }),
    ])
    return { auditPrunedPlayer: pa.count, auditPrunedScouting: sa.count }
  } catch {
    return { auditPrunedPlayer: 0, auditPrunedScouting: 0 }
  }
}

// Erinnerung: geplante Rückkehr ist heute → Trainerstab/Physio sollen bestätigen
// oder die Prognose verlängern (Ausfall bleibt sonst als „überfällig“ stehen).
async function remindPlannedReturns(y: number, m: number, d: number): Promise<number> {
  try {
    const start = new Date(Date.UTC(y, m - 1, d))
    const end = new Date(Date.UTC(y, m - 1, d + 1))
    const due = await prisma.absence.findMany({
      where: { actualReturn: null, expectedReturn: { gte: start, lt: end } },
      include: { player: { select: { id: true, firstName: true, lastName: true, teamId: true, extraTeamIds: true, status: true } } },
    })
    let sent = 0
    for (const a of due) {
      if (a.player.status === 'INACTIVE') continue
      const r = await notifyByRoleTeam(['ADMIN', 'COACH', 'PHYSIO'], playerTeamIds(a.player), {
        title: 'Rückkehr heute geplant',
        body: `Ist ${a.player.firstName} ${a.player.lastName} wieder verfügbar? Im Hub bestätigen oder verlängern.`,
        url: `/players/${a.player.id}?tab=gesundheit`,
        tag: `return-${a.id}`,
      })
      sent += r.sent
    }
    return sent
  } catch {
    return 0
  }
}

// Tages-Backup nach Supabase Storage (nur wenn konfiguriert).
async function runBackup(): Promise<Record<string, unknown>> {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return { backup: 'skipped (SUPABASE_URL/SERVICE_ROLE_KEY fehlen)' }
  try {
    const backup = await buildBackup({ surveyAnswers: true })
    const day = new Date().toISOString().slice(0, 10)
    const file = `hockey-backup-${day}.json`
    const auth = { Authorization: `Bearer ${key}`, apikey: key }

    const up = await fetch(
      `${url}/storage/v1/object/${BACKUP_BUCKET}/${file}`,
      {
        method: 'POST',
        headers: { ...auth, 'Content-Type': 'application/json', 'x-upsert': 'true' },
        body: JSON.stringify(backup),
      },
    )
    if (!up.ok) return { backup: 'error', status: up.status, detail: await up.text() }

    // Aufräumen: nur die neuesten BACKUP_KEEP behalten
    let pruned = 0
    try {
      const listRes = await fetch(`${url}/storage/v1/object/list/${BACKUP_BUCKET}`, {
        method: 'POST',
        headers: { ...auth, 'Content-Type': 'application/json' },
        body: JSON.stringify({ prefix: '', limit: 1000, sortBy: { column: 'name', order: 'asc' } }),
      })
      if (listRes.ok) {
        const items: { name: string }[] = await listRes.json()
        const names = items.map((i) => i.name).filter((n) => n.endsWith('.json')).sort()
        const old = names.slice(0, Math.max(0, names.length - BACKUP_KEEP))
        if (old.length) {
          await fetch(`${url}/storage/v1/object/${BACKUP_BUCKET}`, {
            method: 'DELETE',
            headers: { ...auth, 'Content-Type': 'application/json' },
            body: JSON.stringify({ prefixes: old }),
          })
          pruned = old.length
        }
      }
    } catch {}

    return { backup: 'ok', file, pruned }
  } catch (e: any) {
    return { backup: 'error', message: e?.message }
  }
}

// Täglicher Job (Vercel Cron, 1x/Tag):
//  - schickt Push-Benachrichtigungen für heutige Geburtstage
//  - der DB-Zugriff hält gleichzeitig Supabase wach (kein Auto-Pause)
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET
  if (secret) {
    const auth = req.headers.get('authorization')
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
  }

  // Heutiges Datum in Europe/Berlin (Tag/Monat)
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Berlin',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(new Date())
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value)
  const tDay = get('day')
  const tMonth = get('month')
  const tYear = get('year')

  // Aktive Spielerinnen + Trainerteam — dieser Read hält Supabase wach
  const people = await loadBirthdayPeople({}, {})

  // Termine aus festen Trainingszeiten für die nächsten zwei Wochen anlegen (vor allem anderen,
  // damit ein Fehler bei Push/Backup sie nicht verhindert)
  const trainingUnits = await ensureAllUnits().catch(() => 'error')

  const birthdays = people.filter((p) => {
    const d = new Date(p.birthDate)
    return d.getUTCDate() === tDay && d.getUTCMonth() + 1 === tMonth
  })

  const backup = await runBackup()
  const auditPrune = await pruneAudits()
  const surveyPrune = await pruneSurveyData()
  const returnReminders = await remindPlannedReturns(tYear, tMonth, tDay)

  if (birthdays.length === 0) {
    return NextResponse.json({
      date: `${tDay}.${tMonth}.`,
      birthdays: 0,
      sent: 0,
      ...backup,
      ...auditPrune,
      ...surveyPrune,
      trainingUnits,
      returnReminders,
    })
  }

  const pub = process.env.VAPID_PUBLIC_KEY
  const priv = process.env.VAPID_PRIVATE_KEY
  const subject = process.env.VAPID_SUBJECT || 'mailto:admin@example.com'
  if (!pub || !priv) {
    return NextResponse.json(
      { error: 'VAPID-Schlüssel fehlen (VAPID_PUBLIC_KEY/PRIVATE_KEY).', birthdays: birthdays.length },
      { status: 500 },
    )
  }
  webpush.setVapidDetails(subject, pub, priv)

  const nameOf = (b: (typeof birthdays)[number]) =>
    `${b.firstName} ${b.lastName} (${tYear - new Date(b.birthDate).getUTCFullYear()})`

  const payloadFor = (list: typeof birthdays) => {
    const nm = list.map(nameOf)
    return JSON.stringify({
      title: '🎂 Geburtstag heute',
      body:
        nm.length === 1
          ? `${nm[0]} hat heute Geburtstag.`
          : `Heute haben Geburtstag: ${nm.join(', ')}`,
      url: '/',
      tag: 'birthday',
      count: nm.length,
    })
  }

  // Push je Gerät: nur erlaubte und nicht abgewählte Teams des zugeordneten Nutzers.
  // Geräte von Spielern (Fragebogen-Link) bekommen keine Geburtstage.
  const subs = await prisma.pushSubscription.findMany({
    where: { OR: [{ userId: { not: null } }, { playerId: null }] },
  })
  const userIds = Array.from(
    new Set(subs.map((s) => s.userId).filter((v): v is string => !!v)),
  )
  const users = userIds.length
    ? await prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, role: true, isActive: true, allowedTeamIds: true, birthdayMutedTeamIds: true },
      })
    : []
  const userMap = new Map(users.map((u) => [u.id, u]))
  const perms = await loadPermMatrix()
  const wants = (userId: string | null, b: BirthdayPerson): boolean => {
    const u = userId ? userMap.get(userId) : undefined
    // Trainerteam ist vertraulich: Gerät ohne aktiven Nutzer (Bootstrap/legacy)
    // bekommt nur Spielerinnen.
    if (!u) return !b.staff
    if (u.role === 'ADMIN') return (u.isActive || !b.staff) && !isMuted(b, new Set(u.birthdayMutedTeamIds))
    if (b.staff) {
      // „Alle Mannschaften“ reicht nicht, es braucht die ausdrückliche Zuweisung.
      const role = u.role === 'ATHLETIC' ? 'VIEWER' : u.role
      const canView = (perms[role] ?? DEFAULT_PERMS.VIEWER).SCOUTING.view
      return u.isActive && canView && b.teamIds.some((id) => u.allowedTeamIds.includes(id))
    }
    return u.allowedTeamIds.length === 0 || (b.teamIds.some((id) => u.allowedTeamIds.includes(id)))
  }

  let sent = 0
  let pruned = 0
  for (const s of subs) {
    const list = uniquePeople(birthdays.filter((b) => wants(s.userId, b)))
    if (list.length === 0) continue // dieses Gerät bekommt heute nichts
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        payloadFor(list),
      )
      sent++
    } catch (e: any) {
      const code = e?.statusCode
      if (code === 404 || code === 410) {
        await prisma.pushSubscription.delete({ where: { endpoint: s.endpoint } }).catch(() => {})
        pruned++
      }
    }
  }

  return NextResponse.json({
    date: `${tDay}.${tMonth}.`,
    birthdays: birthdays.length,
    names: birthdays.filter((b) => !b.staff).map(nameOf), // Trainerteam ist vertraulich
    sent,
    returnReminders,
    pruned,
    ...backup,
    ...auditPrune,
    ...surveyPrune,
    trainingUnits,
  })
}
