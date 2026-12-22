import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { denyCoachEdit } from '@/lib/access'
import { TalkSchema } from '@/lib/coach'
import { apiErrorMessage } from '@/lib/apiError'

async function deny(id: string) {
  const rec = await prisma.coachTalk.findUnique({ where: { id }, select: { targetId: true } })
  return rec
    ? denyCoachEdit(rec.targetId)
    : NextResponse.json({ error: 'Eintrag nicht gefunden.' }, { status: 404 })
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const denied = await deny(params.id)
  if (denied) return denied
  try {
    const { date, ...d } = TalkSchema.partial().parse(await req.json())
    const updated = await prisma.coachTalk.update({
      where: { id: params.id },
      data: { ...d, ...(date ? { date: new Date(date) } : {}) },
    })
    return NextResponse.json(updated)
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  const denied = await deny(params.id)
  if (denied) return denied
  await prisma.coachTalk.delete({ where: { id: params.id } })
  return NextResponse.json({ ok: true })
}
