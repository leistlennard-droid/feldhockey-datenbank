import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { denyCoachEdit } from '@/lib/access'
import { AgreementSchema } from '@/lib/coach'
import { apiErrorMessage } from '@/lib/apiError'

async function deny(id: string) {
  const rec = await prisma.coachAgreement.findUnique({ where: { id }, select: { targetId: true } })
  return rec
    ? denyCoachEdit(rec.targetId)
    : NextResponse.json({ error: 'Eintrag nicht gefunden.' }, { status: 404 })
}

const Schema = AgreementSchema.extend({
  owner: AgreementSchema.shape.owner.removeDefault(),
  status: z.enum(['OPEN', 'DONE', 'DROPPED']),
}).partial()

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const denied = await deny(params.id)
  if (denied) return denied
  try {
    const { dueDate, ...d } = Schema.parse(await req.json())
    const updated = await prisma.coachAgreement.update({
      where: { id: params.id },
      data: {
        ...d,
        ...(dueDate !== undefined ? { dueDate: dueDate ? new Date(dueDate) : null } : {}),
        ...(d.status ? { closedAt: d.status === 'OPEN' ? null : new Date() } : {}),
      },
    })
    return NextResponse.json(updated)
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  const denied = await deny(params.id)
  if (denied) return denied
  await prisma.coachAgreement.delete({ where: { id: params.id } })
  return NextResponse.json({ ok: true })
}
