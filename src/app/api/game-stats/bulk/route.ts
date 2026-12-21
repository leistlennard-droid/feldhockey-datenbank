import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { apiErrorMessage } from '@/lib/apiError'
import { denyPlayers } from '@/lib/access'

// „Spiel abschließen“: Bewertung, Tore, Assists für alle Eingesetzten in einem Schritt
const Schema = z.object({
  date: z.string().min(1),
  eventType: z.enum(['GAME', 'TRAINING', 'TOURNAMENT', 'TEST_MATCH']).default('GAME'),
  opponent: z.string().trim().nullable().optional(),
  result: z.string().trim().nullable().optional(),
  entries: z
    .array(
      z.object({
        playerId: z.string().min(1),
        coachRating: z.number().min(1).max(10).nullable().optional(),
        goals: z.number().int().min(0).default(0),
        assists: z.number().int().min(0).default(0),
        notes: z.string().trim().nullable().optional(),
      }),
    )
    .min(1)
    .max(40),
})

export async function POST(req: Request) {
  try {
    const d = Schema.parse(await req.json())
    const ids = d.entries.map((e) => e.playerId)
    const denied = await denyPlayers(ids)
    if (denied) return denied

    const date = new Date(d.date)
    const dayStart = new Date(date); dayStart.setHours(0, 0, 0, 0)
    const dayEnd = new Date(dayStart.getTime() + 86_400_000)
    // Doppelte vermeiden: wer für diesen Tag (und Gegner) schon erfasst ist, wird übersprungen
    const existing = await prisma.gameStat.findMany({
      where: {
        playerId: { in: ids },
        date: { gte: dayStart, lt: dayEnd },
        opponent: d.opponent || null,
      },
      select: { playerId: true },
    })
    const done = new Set(existing.map((e) => e.playerId))
    const toCreate = d.entries.filter((e) => !done.has(e.playerId))
    if (toCreate.length) {
      await prisma.gameStat.createMany({
        data: toCreate.map((e) => ({
          playerId: e.playerId,
          date,
          eventType: d.eventType,
          opponent: d.opponent || null,
          result: d.result || null,
          coachRating: e.coachRating ?? null,
          goals: e.goals,
          assists: e.assists,
          notes: e.notes || null,
        })),
      })
    }
    return NextResponse.json({ created: toCreate.length, skipped: done.size }, { status: 201 })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
