import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSession, canMedical } from '@/lib/session'
import { apiErrorMessage } from '@/lib/apiError'

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  if (!canMedical(getSession()))
    return NextResponse.json({ error: 'Medizinische Daten: nur Physio/Admin.' }, { status: 403 })
  try {
    await prisma.absenceUpdate.delete({ where: { id: params.id } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
