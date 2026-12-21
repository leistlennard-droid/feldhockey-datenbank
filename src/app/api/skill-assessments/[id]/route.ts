import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { apiErrorMessage } from '@/lib/apiError'
import { denyPlayerRecord } from '@/lib/access'

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  const denied = await denyPlayerRecord('skillAssessment', params.id)
  if (denied) return denied
  try {
    await prisma.skillAssessment.delete({ where: { id: params.id } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
