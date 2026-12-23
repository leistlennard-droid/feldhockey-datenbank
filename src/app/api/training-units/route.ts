import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { apiErrorMessage } from '@/lib/apiError'
import { denyTeam } from '@/lib/access'
import { findEmptyAutoUnit } from '@/lib/trainingTimes'

export const runtime = 'nodejs'

const block = z.object({
  part: z.string(),
  title: z.string(),
  desc: z.string(),
  minutes: z.number().int().min(0).max(240).nullable(),
  imageUrl: z.string().nullable().optional(),
})

const Schema = z.object({
  seasonPlanId: z.string().nullable().optional(),
  phaseId: z.string().nullable().optional(),
  teamId: z.string().nullable().optional(),
  subTeam: z.string().nullable().optional(),
  trainingGroup: z.string().nullable().optional(),
  date: z.string(),
  focus: z.string().nullable().optional(),
  load: z.number().int().min(0).max(10).nullable().optional(),
  content: z.string().nullable().optional(),
  blocks: z.array(block).optional(),
  notes: z.string().nullable().optional(),
})

export async function POST(req: Request) {
  try {
    const d = Schema.parse(await req.json())
    const denied = d.teamId ? denyTeam(d.teamId) : null
    if (denied) return denied
    // Team-Geltung aus dem Plan ableiten, falls Plan angegeben
    let teamId = d.teamId ?? null
    let subTeam = d.subTeam ?? null
    let trainingGroup = d.trainingGroup ?? null
    if (d.seasonPlanId) {
      const plan = await prisma.seasonPlan.findUnique({
        where: { id: d.seasonPlanId },
        select: { teamId: true, subTeam: true, trainingGroup: true },
      })
      if (plan) {
        teamId = plan.teamId
        subTeam = plan.subTeam
        trainingGroup = plan.trainingGroup
      }
    }
    const data = {
      seasonPlanId: d.seasonPlanId ?? null,
      phaseId: d.phaseId ?? null,
      teamId,
      subTeam,
      trainingGroup,
      date: new Date(d.date),
      focus: d.focus ?? null,
      load: d.load ?? null,
      content: d.content ?? null,
      blocks: d.blocks ?? undefined,
      notes: d.notes ?? null,
    }
    const emptyId = d.seasonPlanId ? await findEmptyAutoUnit(teamId, data.date) : null
    const created = emptyId
      ? await prisma.trainingUnit.update({ where: { id: emptyId }, data })
      : await prisma.trainingUnit.create({ data })
    return NextResponse.json(created, { status: 201 })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
