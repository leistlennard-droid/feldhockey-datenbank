import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { allowedPlayerWhere, denyTeam } from '@/lib/access'
import { inTeams, membershipOps } from '@/lib/playerTeams'
import { isAdultCategory } from '@/lib/season'
import { readXlsxFirstSheet } from '@/lib/xlsx'
import { parseSpond } from '@/lib/spondImport'
import { formatTeamLabel } from '@/lib/team'
import { apiErrorMessage } from '@/lib/apiError'

export const runtime = 'nodejs'

export async function POST(req: Request) {
  try {
    const form = await req.formData()
    const teamId = String(form.get('teamId') || '')
    const file = form.get('file')

    if (!teamId) return NextResponse.json({ error: 'Kein Team gewählt.' }, { status: 400 })
    const denied = denyTeam(teamId)
    if (denied) return denied
    if (!(file instanceof File)) return NextResponse.json({ error: 'Keine Datei hochgeladen.' }, { status: 400 })

    const team = await prisma.team.findUnique({ where: { id: teamId } })
    if (!team) return NextResponse.json({ error: 'Team nicht gefunden.' }, { status: 404 })

    const buf = Buffer.from(await file.arrayBuffer())
    let parsed
    try {
      parsed = parseSpond(readXlsxFirstSheet(buf))
    } catch (e: any) {
      return NextResponse.json({ error: `Datei konnte nicht gelesen werden: ${e.message}` }, { status: 400 })
    }

    const existing = await prisma.player.findMany({
      where: inTeams(teamId),
      select: { teamId: true, firstName: true, lastName: true, birthDate: true, jerseyNumber: true },
    })
    const keyOf = (p: { firstName: string; lastName: string; birthDate: Date }) =>
      `${p.firstName.toLowerCase()}|${p.lastName.toLowerCase()}|${p.birthDate.toISOString().slice(0, 10)}`
    const existKey = new Set(existing.map(keyOf))
    // Damen/Herren: wer schon in einer anderen Mannschaft steht, wird zusätzlich
    // aufgenommen statt doppelt angelegt.
    const elsewhere = isAdultCategory(team.category)
      ? await prisma.player.findMany({
          where: { AND: [allowedPlayerWhere(), { leftAt: null, team: { archived: false }, NOT: inTeams(teamId) }] },
          select: { id: true, teamId: true, extraTeamIds: true, firstName: true, lastName: true, birthDate: true },
        })
      : []
    const elsewhereByKey = new Map(elsewhere.map((p) => [keyOf(p), p]))
    const usedJerseys = new Set(existing.filter((p) => p.teamId === teamId).map((p) => p.jerseyNumber).filter((n): n is number => n != null))

    const toCreate: any[] = []
    const skipped: { name: string; reason: string }[] = []

    for (const p of parsed.players) {
      if (!p.birthDate) {
        skipped.push({ name: p.rawName, reason: 'kein gültiges Geburtsdatum' })
        continue
      }
      const key = keyOf({ ...p, birthDate: p.birthDate })
      if (existKey.has(key)) {
        skipped.push({ name: p.rawName, reason: 'existiert bereits im Team' })
        continue
      }
      existKey.add(key)

      const known = elsewhereByKey.get(key)
      if (known) {
        const next = [...known.extraTeamIds, teamId]
        await prisma.$transaction([
          prisma.player.update({ where: { id: known.id }, data: { extraTeamIds: next } }),
          prisma.playerAudit.create({
            data: { playerId: known.id, field: 'extraTeamIds', oldValue: [...known.extraTeamIds].sort().join(', ') || null, newValue: [...next].sort().join(', ') },
          }),
          ...membershipOps(prisma, known.id, [known.teamId, ...next], [team]),
        ])
        skipped.push({ name: p.rawName, reason: 'gibt es schon, steht jetzt zusätzlich in dieser Mannschaft' })
        continue
      }

      let jersey = p.jersey
      if (jersey == null || usedJerseys.has(jersey)) jersey = null
      if (jersey != null) usedJerseys.add(jersey)

      toCreate.push({
        firstName: p.firstName,
        lastName: p.lastName,
        birthDate: p.birthDate,
        position: 'MID',
        jerseyNumber: jersey,
        subTeam: p.subTeam,
        phone: p.phone,
        cornerOffense: [],
        cornerDefense: [],
        teamId,
      })
    }

    const label = formatTeamLabel(team)
    for (const d of toCreate) {
      const pl = await prisma.player.create({ data: d })
      await prisma.teamMembership.create({
        data: { playerId: pl.id, teamId, teamLabel: label, fromDate: pl.joinedAt },
      })
    }

    return NextResponse.json({
      teamId,
      total: parsed.total,
      created: toCreate.length,
      skipped,
    })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
