import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { apiErrorMessage } from '@/lib/apiError'
import { denyPlayer, allowedViaPlayerWhere } from '@/lib/access'

const ConvSchema = z.object({
  playerId: z.string(),
  date: z.string(),
  topic: z.enum(['SEASON_REVIEW', 'GAME_ANALYSIS', 'PERSONAL', 'INJURY', 'CAREER', 'TEAM_DYNAMICS', 'PERFORMANCE', 'OTHER']),
  mood: z.enum(['POSITIVE', 'NEUTRAL', 'TENSE', 'CRITICAL']).default('NEUTRAL'),
  tags: z.array(z.string()).default([]),
  summary: z.string().min(1),
  notes: z.string().optional().nullable(),
  agreements: z.string().optional().nullable(),
  confidential: z.boolean().default(false),
  ledById: z.string().optional().nullable(),
})

export async function GET(req: Request) {
  const url = new URL(req.url)
  const playerId = url.searchParams.get('playerId')
  const where: any = { ...allowedViaPlayerWhere() }
  if (playerId) where.playerId = playerId
  const items = await prisma.conversation.findMany({
    where,
    orderBy: { date: 'desc' },
    include: {
      player: { select: { firstName: true, lastName: true } },
      ledBy: { select: { name: true } },
    },
  })
  return NextResponse.json(items)
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const data = ConvSchema.parse(body)
    const denied = await denyPlayer(data.playerId)
    if (denied) return denied
    const created = await prisma.conversation.create({
      data: { ...data, date: new Date(data.date) },
    })
    return NextResponse.json(created, { status: 201 })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
