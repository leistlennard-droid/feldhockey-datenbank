import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { apiErrorMessage } from '@/lib/apiError'
import { denyTeamRecord } from '@/lib/access'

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
    await prisma.trainingUnit.delete({ where: { id: params.id } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
