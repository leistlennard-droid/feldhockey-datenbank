import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { getSession, isAdmin } from '@/lib/session'
import { formatTeamLabel } from '@/lib/team'
import { apiErrorMessage } from '@/lib/apiError'

// Saisonwechsel: neue Mannschaften anlegen, Spielerinnen verschieben,
// Trainer-Zugriff übernehmen und die alten Mannschaften archivieren.
const Schema = z.object({
  targetSeason: z.string().trim().min(4).max(20),
  seasonType: z.enum(['FELD', 'HALLE']).nullish().transform((v) => v ?? null),
  archiveTeamIds: z.array(z.string()).default([]),
  teams: z
    .array(
      z.object({
        category: z.string().trim().min(1).max(40),
        name: z.string().trim().min(1).max(80),
        color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).nullable().optional(),
        birthYearFrom: z.number().int().min(1950).max(2100).nullable().optional(),
        birthYearTo: z.number().int().min(1950).max(2100).nullable().optional(),
        // Trainer mit Zugriff auf diese alten Mannschaften bekommen auch die neue
        accessFromTeamIds: z.array(z.string()).default([]),
        playerIds: z.array(z.string()).default([]),
      }),
    )
    .min(1),
  // Spielerinnen, die in eine bestehende Mannschaft wechseln (z.B. Damen 2)
  moves: z.array(z.object({ playerId: z.string(), teamId: z.string() })).default([]),
})

export async function POST(req: Request) {
  if (!isAdmin(getSession())) {
    return NextResponse.json({ error: 'Nur Admins können eine neue Saison anlegen.' }, { status: 403 })
  }
  try {
    const d = Schema.parse(await req.json())
    const allIds = [...d.teams.flatMap((t) => t.playerIds), ...d.moves.map((m) => m.playerId)]
    if (new Set(allIds).size !== allIds.length) {
      return NextResponse.json({ error: 'Eine Spielerin ist mehreren Mannschaften zugeordnet.' }, { status: 400 })
    }

    const result = await prisma.$transaction(
      async (tx) => {
        const now = new Date()
        const players = await tx.player.findMany({
          where: { id: { in: allIds } },
          select: { id: true, teamId: true, jerseyNumber: true },
        })
        const byId = new Map(players.map((p) => [p.id, p]))

        async function movePlayers(team: { id: string; category: string; name: string; season: string | null; seasonType: string | null }, ids: string[]) {
          const label = formatTeamLabel(team)
          const taken = new Set(
            (await tx.player.findMany({
              where: { teamId: team.id, jerseyNumber: { not: null }, id: { notIn: ids } },
              select: { jerseyNumber: true },
            })).map((p) => p.jerseyNumber as number),
          )
          let moved = 0
          for (const id of ids) {
            const p = byId.get(id)
            if (!p || p.teamId === team.id) continue
            const dropNumber = p.jerseyNumber != null && taken.has(p.jerseyNumber)
            if (p.jerseyNumber != null && !dropNumber) taken.add(p.jerseyNumber)
            await tx.player.update({
              where: { id },
              data: { teamId: team.id, ...(dropNumber ? { jerseyNumber: null } : {}) },
            })
            await tx.playerAudit.create({ data: { playerId: id, field: 'teamId', oldValue: p.teamId, newValue: team.id } })
            if (dropNumber) {
              await tx.playerAudit.create({
                data: { playerId: id, field: 'jerseyNumber', oldValue: String(p.jerseyNumber), newValue: null },
              })
            }
            await tx.teamMembership.updateMany({ where: { playerId: id, toDate: null }, data: { toDate: now } })
            await tx.teamMembership.create({ data: { playerId: id, teamId: team.id, teamLabel: label, fromDate: now } })
            moved++
          }
          return moved
        }

        let created = 0
        let moved = 0
        for (const t of d.teams) {
          const existing = await tx.team.findFirst({
            where: { category: t.category, name: t.name, season: d.targetSeason, seasonType: d.seasonType },
          })
          const team =
            existing ??
            (await tx.team.create({
              data: {
                category: t.category,
                name: t.name,
                season: d.targetSeason,
                seasonType: d.seasonType,
                color: t.color ?? null,
                birthYearFrom: t.birthYearFrom ?? null,
                birthYearTo: t.birthYearTo ?? null,
              },
            }))
          if (!existing) created++
          moved += await movePlayers(team, t.playerIds)

          // Zugriff: wer eine der alten Mannschaften sehen durfte, sieht auch die neue
          if (t.accessFromTeamIds.length) {
            const users = await tx.user.findMany({
              where: { allowedTeamIds: { hasSome: t.accessFromTeamIds } },
              select: { id: true, allowedTeamIds: true },
            })
            for (const u of users) {
              if (u.allowedTeamIds.includes(team.id)) continue
              await tx.user.update({ where: { id: u.id }, data: { allowedTeamIds: [...u.allowedTeamIds, team.id] } })
            }
            // Geburtstagserinnerung: waren alle alten Mannschaften abgewählt, bleibt es auch die neue
            if (!existing) {
              const muted = await tx.user.findMany({
                where: { birthdayMutedTeamIds: { hasEvery: t.accessFromTeamIds } },
                select: { id: true },
              })
              await tx.user.updateMany({
                where: { id: { in: muted.map((u) => u.id) } },
                data: { birthdayMutedTeamIds: { push: team.id } },
              })
            }
          }
        }

        const byTeam = new Map<string, string[]>()
        for (const m of d.moves) byTeam.set(m.teamId, [...(byTeam.get(m.teamId) ?? []), m.playerId])
        for (const [teamId, ids] of byTeam) {
          const team = await tx.team.findUnique({ where: { id: teamId } })
          if (!team) throw new Error('Zielmannschaft nicht gefunden.')
          moved += await movePlayers(team, ids)
        }

        const archived = d.archiveTeamIds.length
          ? (await tx.team.updateMany({ where: { id: { in: d.archiveTeamIds } }, data: { archived: true } })).count
          : 0
        return { created, moved, archived }
      },
      { timeout: 60000 },
    )
    return NextResponse.json(result, { status: 201 })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
