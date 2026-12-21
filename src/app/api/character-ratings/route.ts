import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { apiErrorMessage } from '@/lib/apiError'
import { denyPlayer } from '@/lib/access'

const RatingSchema = z.object({
  playerId: z.string(),
  ratedAt: z.string(),
  leadership: z.number().min(1).max(10).optional().nullable(),
  coachability: z.number().min(1).max(10).optional().nullable(),
  resilience: z.number().min(1).max(10).optional().nullable(),
  teamIntegration: z.number().min(1).max(10).optional().nullable(),
  workEthic: z.number().min(1).max(10).optional().nullable(),
  pressureResponse: z.number().min(1).max(10).optional().nullable(),
  notes: z.string().optional().nullable(),
})

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const data = RatingSchema.parse(body)
    const denied = await denyPlayer(data.playerId)
    if (denied) return denied
    const created = await prisma.characterRating.create({
      data: { ...data, ratedAt: new Date(data.ratedAt) },
    })
    return NextResponse.json(created, { status: 201 })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
