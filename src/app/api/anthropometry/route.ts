import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { apiErrorMessage } from '@/lib/apiError'
import { denyPlayer } from '@/lib/access'

const AnthSchema = z.object({
  playerId: z.string(),
  measuredAt: z.string(),
  height: z.number().optional().nullable(),
  weight: z.number().optional().nullable(),
  bodyFatPct: z.number().optional().nullable(),
  wingspan: z.number().optional().nullable(),
  sittingHeight: z.number().optional().nullable(),
  legLength: z.number().optional().nullable(),
  notes: z.string().optional().nullable(),
})

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const data = AnthSchema.parse(body)
    const denied = await denyPlayer(data.playerId)
    if (denied) return denied
    const created = await prisma.anthropometry.create({
      data: { ...data, measuredAt: new Date(data.measuredAt) },
    })
    return NextResponse.json(created, { status: 201 })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
