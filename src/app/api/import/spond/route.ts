import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { denyTeam } from '@/lib/access'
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
      where: { teamId },
      select: { firstName: true, lastName: true, birthDate: true, jerseyNumber: true },
    })
    const existKey = new Set(
      existing.map((p) => `${p.firstName.toLowerCase()}|${p.lastName.toLowerCase()}|${p.birthDate.toISOString().slice(0, 10)}`),
    )
    const usedJerseys = new Set(existing.map((p) => p.jerseyNumber).filter((n): n is number => n != null))

    const toCreate: any[] = []
    const skipped: { name: string; reason: string }[] = []

    for (const p of parsed.players) {
      if (!p.birthDate) {
        skipped.push({ name: p.rawName, reason: 'kein gültiges Geburtsdatum' })
        continue
      }
      const key = `${p.firstName.toLowerCase()}|${p.lastName.toLowerCase()}|${p.birthDate.toISOString().slice(0, 10)}`
      if (existKey.has(key)) {
        skipped.push({ name: p.rawName, reason: 'existiert bereits im Team' })
        continue
      }
      existKey.add(key)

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
