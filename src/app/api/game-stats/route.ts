import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { apiErrorMessage } from '@/lib/apiError'
import { denyPlayer, allowedViaPlayerWhere } from '@/lib/access'

const GameStatSchema = z.object({
  playerId: z.string().min(1),
  date: z.string(),
  eventType: z.enum(['GAME', 'TRAINING', 'TOURNAMENT', 'TEST_MATCH']).default('GAME'),
  opponent: z.string().optional().nullable(),
  homeAway: z.enum(['HOME', 'AWAY', 'NEUTRAL']).optional().nullable(),
  result: z.string().optional().nullable(),
  minutesPlayed: z.number().int().optional().nullable(),
  goals: z.number().int().min(0).default(0),
  assists: z.number().int().min(0).default(0),
  coachRating: z.number().min(1).max(10).optional().nullable(),
  notes: z.string().optional().nullable(),
})

export async function GET(req: Request) {
  const url = new URL(req.url)
  const playerId = url.searchParams.get('playerId')
  const items = await prisma.gameStat.findMany({
    where: { ...allowedViaPlayerWhere(), ...(playerId ? { playerId } : {}) },
    orderBy: { date: 'desc' },
  })
  return NextResponse.json(items)
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const data = GameStatSchema.parse(body)
    const denied = await denyPlayer(data.playerId)
    if (denied) return denied
    const created = await prisma.gameStat.create({
      data: { ...data, date: new Date(data.date) },
    })
    return NextResponse.json(created, { status: 201 })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
