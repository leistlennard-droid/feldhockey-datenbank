import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { apiErrorMessage } from '@/lib/apiError'
import { denyTeamRecord } from '@/lib/access'

export const runtime = 'nodejs'

const Schema = z.object({
  date: z.string(),
  label: z.string().min(1),
  type: z.enum(['SPIEL', 'TURNIER', 'TESTTAG', 'SONSTIGES']).default('SONSTIGES'),
})

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const denied = await denyTeamRecord('seasonPlan', params.id)
  if (denied) return denied
  try {
    const d = Schema.parse(await req.json())
    const created = await prisma.planKeyDate.create({
      data: {
        seasonPlanId: params.id,
        date: new Date(d.date),
        label: d.label,
        type: d.type,
      },
    })
    return NextResponse.json(created, { status: 201 })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}

export async function DELETE(req: Request) {
  try {
    const keyDateId = new URL(req.url).searchParams.get('keyDateId')
    if (!keyDateId) return NextResponse.json({ error: 'keyDateId fehlt' }, { status: 400 })
    await prisma.planKeyDate.delete({ where: { id: keyDateId } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
