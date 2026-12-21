import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { canEditArea } from '@/lib/permissions'
import { apiErrorMessage } from '@/lib/apiError'
import { denyPlayerRecord } from '@/lib/access'

const NO_EDIT = NextResponse.json({ error: 'Keine Berechtigung.' }, { status: 403 })

const PatchSchema = z.object({
  reason: z.enum(['URLAUB', 'LK_FAHRT', 'ARBEIT', 'SCHULE', 'SONSTIGES']).optional(),
  startDate: z.string().optional(),
  endDate: z.string().nullable().optional(),
  note: z.string().nullable().optional(),
})

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const denied = await denyPlayerRecord('availability', params.id)
  if (denied) return denied
  if (!(await canEditArea('KADER'))) return NO_EDIT
  try {
    const d = PatchSchema.parse(await req.json())
    const data: Record<string, unknown> = {}
    if (d.reason !== undefined) data.reason = d.reason
    if (d.startDate !== undefined) data.startDate = new Date(d.startDate)
    if (d.endDate !== undefined) data.endDate = d.endDate ? new Date(d.endDate) : null
    if (d.note !== undefined) data.note = d.note
    const updated = await prisma.availability.update({ where: { id: params.id }, data })
    return NextResponse.json(updated)
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  const denied = await denyPlayerRecord('availability', params.id)
  if (denied) return denied
  if (!(await canEditArea('KADER'))) return NO_EDIT
  try {
    await prisma.availability.delete({ where: { id: params.id } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
