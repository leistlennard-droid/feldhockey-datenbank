import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { getSession, canEdit } from '@/lib/session'
import { apiErrorMessage } from '@/lib/apiError'

export const runtime = 'nodejs'

const PatchSchema = z.object({
  done: z.boolean().optional(),
  title: z.string().min(1).optional(),
  dueDate: z.string().nullable().optional(),
})

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  if (!canEdit(getSession())) return NextResponse.json({ error: 'Nur Trainerstab.' }, { status: 403 })
  try {
    const d = PatchSchema.parse(await req.json())
    const data: Record<string, unknown> = {}
    if (d.done !== undefined) data.done = d.done
    if (d.title !== undefined) data.title = d.title
    if (d.dueDate !== undefined) data.dueDate = d.dueDate ? new Date(d.dueDate) : null
    const updated = await prisma.coachTodo.update({ where: { id: params.id }, data })
    return NextResponse.json(updated)
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  if (!canEdit(getSession())) return NextResponse.json({ error: 'Nur Trainerstab.' }, { status: 403 })
  try {
    await prisma.coachTodo.delete({ where: { id: params.id } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
