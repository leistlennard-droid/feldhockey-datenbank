import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { apiErrorMessage } from '@/lib/apiError'
import { denyTeamRecord } from '@/lib/access'

export const runtime = 'nodejs'

const PatchSchema = z.object({
  name: z.string().min(1).optional(),
  notes: z.string().nullable().optional(),
  microTemplate: z
    .array(
      z.object({
        weekday: z.number().int().min(1).max(7),
        label: z.string(),
        focus: z.string(),
        load: z.number().int().min(0).max(10).nullable(),
      }),
    )
    .optional(),
  restore: z.boolean().optional(),
})

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const denied = await denyTeamRecord('seasonPlan', params.id)
  if (denied) return denied
  try {
    const { restore, microTemplate, ...rest } = PatchSchema.parse(await req.json())
    const data: Record<string, unknown> = { ...rest }
    if (microTemplate) data.microTemplate = microTemplate
    if (restore) data.deletedAt = null
    const updated = await prisma.seasonPlan.update({ where: { id: params.id }, data })
    return NextResponse.json(updated)
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}

// Standard: Papierkorb (Soft-Delete). ?hard=true = endgültig.
export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  const denied = await denyTeamRecord('seasonPlan', params.id)
  if (denied) return denied
  try {
    const hard = new URL(req.url).searchParams.get('hard') === 'true'
    if (hard) {
      await prisma.seasonPlan.delete({ where: { id: params.id } })
      return NextResponse.json({ ok: true, hard: true })
    }
    await prisma.seasonPlan.update({
      where: { id: params.id },
      data: { deletedAt: new Date() },
    })
    return NextResponse.json({ ok: true, trashed: true })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
