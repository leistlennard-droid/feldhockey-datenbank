import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { DEFAULT_MICRO_TEMPLATE } from '@/lib/labels'
import { apiErrorMessage } from '@/lib/apiError'
import { denyTeam } from '@/lib/access'

export const runtime = 'nodejs'

const Schema = z.object({
  teamId: z.string().nullable().optional(),
  subTeam: z.string().nullable().optional(),
  trainingGroup: z.string().nullable().optional(),
  season: z.string().min(1),
  name: z.string().min(1),
  notes: z.string().nullable().optional(),
})

export async function POST(req: Request) {
  try {
    const d = Schema.parse(await req.json())
    const denied = d.teamId ? denyTeam(d.teamId) : null
    if (denied) return denied
    const created = await prisma.seasonPlan.create({
      data: {
        teamId: d.teamId ?? null,
        subTeam: d.subTeam ?? null,
        trainingGroup: d.trainingGroup ?? null,
        season: d.season,
        name: d.name,
        notes: d.notes ?? null,
        microTemplate: DEFAULT_MICRO_TEMPLATE as unknown as object,
      },
    })
    return NextResponse.json(created, { status: 201 })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
