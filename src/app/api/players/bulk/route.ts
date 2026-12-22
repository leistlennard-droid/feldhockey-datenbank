import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { POSITION_VALUES } from '@/lib/labels'
import { apiErrorMessage } from '@/lib/apiError'
import { denyPlayers, denyTeam } from '@/lib/access'
import { checkExtraTeams } from '@/lib/extraTeams'
import { membershipOps } from '@/lib/playerTeams'

const Schema = z.object({
  ids: z.array(z.string().min(1)).min(1),
  action: z.enum(['archive', 'delete', 'setPosition', 'setSubTeam', 'setTrainingGroup', 'setTeam', 'addTeam', 'removeTeam']),
  value: z.string().nullable().optional(),
  reason: z.string().nullable().optional(),
})

export async function POST(req: Request) {
  try {
    const d = Schema.parse(await req.json())
    const denied = await denyPlayers(d.ids)
    if (denied) return denied

    if (d.action === 'setPosition' && !POSITION_VALUES.includes(d.value as any)) {
      return NextResponse.json({ error: 'Ungültige Position.' }, { status: 400 })
    }

    // Mannschaftswechsel (z.B. Saisonwechsel Jugend): Zielteam muss erlaubt sein
    let targetTeam: Awaited<ReturnType<typeof prisma.team.findUnique>> = null
    let takenNumbers = new Set<number>()
    if (d.action === 'setTeam') {
      if (!d.value) return NextResponse.json({ error: 'Keine Mannschaft gewählt.' }, { status: 400 })
      const deniedTeam = denyTeam(d.value)
      if (deniedTeam) return deniedTeam
      targetTeam = await prisma.team.findUnique({ where: { id: d.value } })
      if (!targetTeam) return NextResponse.json({ error: 'Mannschaft nicht gefunden.' }, { status: 404 })
      if (targetTeam.kind === 'STAFF') {
        return NextResponse.json({ error: 'In das Trainer-Scouting können keine Spielerinnen verschoben werden.' }, { status: 400 })
      }
      const taken = await prisma.player.findMany({
        where: { teamId: targetTeam.id, jerseyNumber: { not: null } },
        select: { jerseyNumber: true },
      })
      takenNumbers = new Set(taken.map((t) => t.jerseyNumber as number))
    }

    // Zusätzliche Mannschaft (z.B. 1. und 2. Damen): Hauptmannschaft bleibt unverändert
    let extraTeam: Awaited<ReturnType<typeof checkExtraTeams>>['teams'][number] | null = null
    if (d.action === 'addTeam') {
      const extra = await checkExtraTeams(d.value ? [d.value] : [])
      if (extra.error) return extra.error
      extraTeam = extra.teams[0] ?? null
    }
    if ((d.action === 'addTeam' || d.action === 'removeTeam') && !d.value) {
      return NextResponse.json({ error: 'Keine Mannschaft gewählt.' }, { status: 400 })
    }
    if (d.action === 'removeTeam') {
      const deniedTeam = denyTeam(d.value)
      if (deniedTeam) return deniedTeam
    }

    const players = await prisma.player.findMany({
      where: { id: { in: d.ids } },
      select: {
        id: true, firstName: true, lastName: true, position: true, subTeam: true, trainingGroup: true,
        status: true, teamId: true, extraTeamIds: true, jerseyNumber: true,
      },
    })

    let updated = 0
    const skipped: { name: string; reason: string }[] = []

    for (const p of players) {
      const name = `${p.firstName} ${p.lastName}`
      try {
        if (d.action === 'archive') {
          await prisma.player.update({
            where: { id: p.id },
            data: { status: 'INACTIVE', leftAt: new Date(), leftReason: d.reason || null },
          })
          updated++
        } else if (d.action === 'delete') {
          // Endgültig löschen (inkl. verknüpfter Daten via Cascade-Relations)
          await prisma.player.delete({ where: { id: p.id } })
          updated++
        } else if (d.action === 'setPosition') {
          if (p.position === d.value) { skipped.push({ name, reason: 'bereits ' + d.value }); continue }
          await prisma.$transaction([
            prisma.player.update({ where: { id: p.id }, data: { position: d.value as any } }),
            prisma.playerAudit.create({
              data: { playerId: p.id, field: 'position', oldValue: p.position, newValue: d.value ?? null },
            }),
          ])
          updated++
        } else if (d.action === 'setSubTeam') {
          const next = d.value && d.value.trim() ? d.value.trim() : null
          if ((p.subTeam ?? null) === next) { skipped.push({ name, reason: 'unverändert' }); continue }
          await prisma.$transaction([
            prisma.player.update({ where: { id: p.id }, data: { subTeam: next } }),
            prisma.playerAudit.create({
              data: { playerId: p.id, field: 'subTeam', oldValue: p.subTeam ?? null, newValue: next },
            }),
          ])
          updated++
        } else if (d.action === 'setTeam' && targetTeam) {
          if (p.teamId === targetTeam.id) { skipped.push({ name, reason: 'bereits in dieser Mannschaft' }); continue }
          // Rückennummer ist je Mannschaft eindeutig: bei Konflikt entfernen
          const dropNumber = p.jerseyNumber != null && takenNumbers.has(p.jerseyNumber)
          const extraTeamIds = p.extraTeamIds.filter((id) => id !== targetTeam!.id)
          await prisma.$transaction([
            prisma.player.update({
              where: { id: p.id },
              data: { teamId: targetTeam.id, extraTeamIds, ...(dropNumber ? { jerseyNumber: null } : {}) },
            }),
            prisma.playerAudit.create({
              data: { playerId: p.id, field: 'teamId', oldValue: p.teamId, newValue: targetTeam.id },
            }),
            ...(dropNumber
              ? [prisma.playerAudit.create({
                  data: { playerId: p.id, field: 'jerseyNumber', oldValue: String(p.jerseyNumber), newValue: null },
                })]
              : []),
            ...membershipOps(prisma, p.id, [targetTeam.id, ...extraTeamIds], p.extraTeamIds.includes(targetTeam.id) ? [] : [targetTeam]),
          ])
          if (p.jerseyNumber != null && !dropNumber) takenNumbers.add(p.jerseyNumber)
          if (dropNumber) skipped.push({ name, reason: `verschoben, Rückennummer #${p.jerseyNumber} war belegt und wurde entfernt` })
          updated++
        } else if (d.action === 'addTeam' || d.action === 'removeTeam') {
          const has = p.extraTeamIds.includes(d.value!)
          if (p.teamId === d.value) {
            skipped.push({ name, reason: d.action === 'addTeam' ? 'bereits in dieser Mannschaft' : 'ist die Hauptmannschaft, bitte verschieben' })
            continue
          }
          if (has === (d.action === 'addTeam')) { skipped.push({ name, reason: 'unverändert' }); continue }
          const next = extraTeam ? [...p.extraTeamIds, extraTeam.id] : p.extraTeamIds.filter((id) => id !== d.value)
          const str = (ids: string[]) => (ids.length ? [...ids].sort().join(', ') : null)
          await prisma.$transaction([
            prisma.player.update({ where: { id: p.id }, data: { extraTeamIds: next } }),
            prisma.playerAudit.create({
              data: { playerId: p.id, field: 'extraTeamIds', oldValue: str(p.extraTeamIds), newValue: str(next) },
            }),
            ...membershipOps(prisma, p.id, [p.teamId, ...next], extraTeam ? [extraTeam] : []),
          ])
          updated++
        } else if (d.action === 'setTrainingGroup') {
          const next = d.value && d.value.trim() ? d.value.trim() : null
          if ((p.trainingGroup ?? null) === next) { skipped.push({ name, reason: 'unverändert' }); continue }
          await prisma.$transaction([
            prisma.player.update({ where: { id: p.id }, data: { trainingGroup: next } }),
            prisma.playerAudit.create({
              data: { playerId: p.id, field: 'trainingGroup', oldValue: p.trainingGroup ?? null, newValue: next },
            }),
          ])
          updated++
        }
      } catch (e: any) {
        skipped.push({ name, reason: e?.message ?? 'Fehler' })
      }
    }

    return NextResponse.json({ updated, skipped, total: d.ids.length })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
