import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { denyCoachEdit } from '@/lib/access'
import { getSession } from '@/lib/session'
import { AgreementSchema } from '@/lib/coach'
import { apiErrorMessage } from '@/lib/apiError'

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const denied = await denyCoachEdit(params.id)
  if (denied) return denied
  try {
    const d = AgreementSchema.parse(await req.json())
    const created = await prisma.coachAgreement.create({
      data: {
        ...d,
        dueDate: d.dueDate ? new Date(d.dueDate) : null,
        targetId: params.id,
        authorName: getSession()!.name,
      },
    })
    return NextResponse.json(created, { status: 201 })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
