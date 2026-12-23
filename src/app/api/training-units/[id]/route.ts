import { NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { apiErrorMessage } from '@/lib/apiError'
import { denyTeamRecord } from '@/lib/access'
import { berlinNow, dayToDate } from '@/lib/survey'

export const runtime = 'nodejs'

const block = z.object({
  part: z.string(),
  title: z.string(),
  desc: z.string(),
  minutes: z.number().int().min(0).max(240).nullable(),
  imageUrl: z.string().nullable().optional(),
})

const PatchSchema = z.object({
  date: z.string().optional(),
  focus: z.string().nullable().optional(),
  load: z.number().int().min(0).max(10).nullable().optional(),
  content: z.string().nullable().optional(),
  blocks: z.array(block).optional(),
  notes: z.string().nullable().optional(),
  phaseId: z.string().nullable().optional(),
})

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const denied = await denyTeamRecord('trainingUnit', params.id)
  if (denied) return denied
  try {
    const d = PatchSchema.parse(await req.json())
    const data: Record<string, unknown> = { ...d }
    if (d.date) data.date = new Date(d.date)
    const updated = await prisma.trainingUnit.update({ where: { id: params.id }, data })
    return NextResponse.json(updated)
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  const denied = await denyTeamRecord('trainingUnit', params.id)
  if (denied) return denied
  try {
    // Termin aus festen Trainingszeiten: leeren und als ausgefallen merken, sonst würde
    // ihn der nächste Abgleich wieder anlegen.
    const auto = await prisma.trainingUnit.updateMany({
      where: { id: params.id, autoKey: { not: null }, date: { gte: dayToDate(berlinNow().day) } },
      data: {
        cancelled: true, seasonPlanId: null, phaseId: null, focus: null, content: null, load: null,
        notes: null, blocks: Prisma.DbNull,
      },
    })
    if (auto.count) return NextResponse.json({ ok: true })
    await prisma.trainingUnit.delete({ where: { id: params.id } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
