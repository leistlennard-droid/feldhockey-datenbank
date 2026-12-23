import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { apiErrorMessage } from '@/lib/apiError'
import { denyTeamRecord } from '@/lib/access'
import { findEmptyAutoUnit } from '@/lib/trainingTimes'

export const runtime = 'nodejs'

const Schema = z.object({ weekStart: z.string() }) // Montag der Zielwoche

type Slot = { weekday: number; label: string; focus: string; load: number | null }

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const denied = await denyTeamRecord('seasonPlan', params.id)
  if (denied) return denied
  try {
    const { weekStart } = Schema.parse(await req.json())
    const plan = await prisma.seasonPlan.findUnique({
      where: { id: params.id },
      include: { phases: true },
    })
    if (!plan) return NextResponse.json({ error: 'Plan nicht gefunden' }, { status: 404 })

    const tpl = (plan.microTemplate as unknown as Slot[]) ?? []
    const base = new Date(weekStart)
    base.setUTCHours(0, 0, 0, 0)

    let created = 0
    let skipped = 0
    for (const s of tpl) {
      if (!s.label || !s.label.trim()) continue
      const d = new Date(base)
      d.setUTCDate(base.getUTCDate() + (s.weekday - 1))

      const dup = await prisma.trainingUnit.findFirst({
        where: {
          seasonPlanId: plan.id,
          date: {
            gte: new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())),
            lt: new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1)),
          },
          focus: s.label,
        },
        select: { id: true },
      })
      if (dup) { skipped++; continue }

      const phase = plan.phases.find((p) => d >= p.startDate && d <= p.endDate)
      const data = {
        seasonPlanId: plan.id,
        phaseId: phase?.id ?? null,
        teamId: plan.teamId,
        subTeam: plan.subTeam,
        trainingGroup: plan.trainingGroup,
        date: d,
        focus: s.label,
        load: s.load ?? null,
        content: s.focus || null,
      }
      const emptyId = await findEmptyAutoUnit(plan.teamId, d)
      if (emptyId) await prisma.trainingUnit.update({ where: { id: emptyId }, data })
      else await prisma.trainingUnit.create({ data })
      created++
    }
    return NextResponse.json({ created, skipped })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
