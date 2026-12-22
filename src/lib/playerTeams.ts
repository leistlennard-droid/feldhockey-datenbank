import type { Prisma, PrismaClient } from '@prisma/client'
import { teamLabel } from '@/lib/labels'

// Eine Person hat genau eine Hauptmannschaft (Player.teamId) und kann zusätzlich in
// weiteren Mannschaften stehen (Player.extraTeamIds), z.B. 1. und 2. Damen.
// Abfragen „wer gehört zu Mannschaft X“ immer über diese Helfer, nie nur über teamId.

type HasTeams = { teamId: string; extraTeamIds: string[] }

export function playerTeamIds(p: HasTeams): string[] {
  return [p.teamId, ...p.extraTeamIds]
}

export function inTeams(ids: string | string[]): Prisma.PlayerWhereInput {
  const list = Array.isArray(ids) ? ids : [ids]
  return { OR: [{ teamId: { in: list } }, { extraTeamIds: { hasSome: list } }] }
}

// Historie fortschreiben: offene Einträge außerhalb von `keepIds` schließen,
// für `added` neue eröffnen. Für $transaction([...]) oder await Promise.all(...).
export function membershipOps(
  db: PrismaClient | Prisma.TransactionClient,
  playerId: string,
  keepIds: string[],
  added: { id: string; category: string; name: string; season: string | null; seasonType: string | null }[],
) {
  const now = new Date()
  return [
    db.teamMembership.updateMany({
      where: { playerId, toDate: null, OR: [{ teamId: null }, { teamId: { notIn: keepIds } }] },
      data: { toDate: now },
    }),
    ...added.map((t) =>
      db.teamMembership.create({
        data: { playerId, teamId: t.id, teamLabel: teamLabel(t, { withName: true }), fromDate: now },
      }),
    ),
  ]
}
