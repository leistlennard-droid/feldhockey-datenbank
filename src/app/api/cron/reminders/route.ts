import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { notifyPlayers } from '@/lib/push'
import { inTeams, playerTeamIds } from '@/lib/playerTeams'
import { berlinNow, dayToDate } from '@/lib/survey'
import { expectedAt, loadSessions, partOf, surveyPlayerSelect, surveyTeamSelect, wellnessDue } from '@/lib/surveyData'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Erinnerung an offene Fragebögen: 8:00 Befinden, 22:15 Training/Spiel (deutsche Zeit).
// Ausgelöst von pg_cron in Supabase (prisma/scripts/erinnerungen-zeitplan.mjs). Der Plan
// läuft in UTC und enthält jede Uhrzeit für Sommer- und Winterzeit; nur der Aufruf in der
// richtigen deutschen Stunde verschickt etwas.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET
  if (secret && req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const now = berlinNow()
  const hour = now.time.slice(0, 2)
  const kind = hour === '08' ? 'wellness' : hour === '22' ? 'session' : null
  if (!kind) return NextResponse.json({ skipped: `Es ist ${now.time} Uhr in Deutschland.` })

  const teams = await prisma.team.findMany({ where: { kind: 'PLAYERS', archived: false }, select: surveyTeamSelect })
  const players = await prisma.player.findMany({
    where: { ...inTeams(teams.map((t) => t.id)), status: { not: 'INACTIVE' }, surveyAccess: { consentAt: { not: null } } },
    select: surveyPlayerSelect,
  })
  const active = players.filter((p) => partOf(p, now.day) === 'ACTIVE')
  const date = dayToDate(now.day)

  if (kind === 'wellness') {
    const done = new Set((await prisma.wellnessEntry.findMany({ where: { date }, select: { playerId: true } })).map((e) => e.playerId))
    const open = active.filter(
      (p) => !done.has(p.id) && wellnessDue(teams.filter((t) => playerTeamIds(p).includes(t.id)), now.day),
    )
    const sent = await notifyPlayers(open, {
      title: 'Wie geht es dir heute?', body: 'Dein kurzer Fragebogen ist bis 18 Uhr offen.', tag: 'survey-wellness',
    })
    return NextResponse.json({ kind, open: open.length, sent })
  }

  const sessions = (await loadSessions(teams, now.day, now.day)).filter((s) => s.active && (!s.endTime || s.endTime <= now.time))
  const done = new Set(
    (await prisma.sessionFeedback.findMany({ where: { date }, select: { playerId: true, unitId: true, lineupId: true } }))
      .map((f) => `${f.playerId}|${f.unitId ?? f.lineupId}`),
  )
  const open = active.filter((p) => sessions.some((s) => expectedAt(p, s) && !done.has(`${p.id}|${s.id}`)))
  const sent = await notifyPlayers(open, {
    title: 'Wie war es heute?', body: 'Drei kurze Fragen, offen bis morgen um 12 Uhr.', tag: 'survey-session',
  })
  return NextResponse.json({ kind, open: open.length, sent })
}
