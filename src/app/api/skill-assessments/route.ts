import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { apiErrorMessage } from '@/lib/apiError'
import { denyPlayer, allowedViaPlayerWhere } from '@/lib/access'

const skill = z.number().min(0).max(10).nullable().optional()

const SkillSchema = z.object({
  playerId: z.string().min(1),
  date: z.string(),
  occasion: z.enum(['TESTSPIEL', 'LIGASPIEL', 'ALLGEMEIN']).default('ALLGEMEIN'),
  baBag: skill,
  torschuss: skill,
  feldschlenzer: skill,
  oneVsOne: skill,
  indivDefense: skill,
  coaching: skill,
  overall: z.number().int().min(0).max(100).nullable().optional(),
  strengths: z.string().nullable().optional(),
  developmentAreas: z.string().nullable().optional(),
})

export async function GET(req: Request) {
  const url = new URL(req.url)
  const playerId = url.searchParams.get('playerId')
  const items = await prisma.skillAssessment.findMany({
    where: { ...allowedViaPlayerWhere(), ...(playerId ? { playerId } : {}) },
    orderBy: { date: 'desc' },
  })
  return NextResponse.json(items)
}

export async function POST(req: Request) {
  try {
    const d = SkillSchema.parse(await req.json())
    const denied = await denyPlayer(d.playerId)
    if (denied) return denied
    const created = await prisma.skillAssessment.create({
      data: {
        playerId: d.playerId,
        date: new Date(d.date),
        occasion: d.occasion,
        baBag: d.baBag ?? null,
        torschuss: d.torschuss ?? null,
        feldschlenzer: d.feldschlenzer ?? null,
        oneVsOne: d.oneVsOne ?? null,
        indivDefense: d.indivDefense ?? null,
        coaching: d.coaching ?? null,
        overall: d.overall ?? null,
        strengths: d.strengths ?? null,
        developmentAreas: d.developmentAreas ?? null,
      },
    })
    return NextResponse.json(created, { status: 201 })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
