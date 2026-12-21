import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSession, canEdit } from '@/lib/session'
import { apiErrorMessage } from '@/lib/apiError'

export const runtime = 'nodejs'

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  if (!canEdit(getSession())) {
    return NextResponse.json({ error: 'Nur Trainerstab.' }, { status: 403 })
  }
  try {
    await prisma.teamNote.delete({ where: { id: params.id } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
