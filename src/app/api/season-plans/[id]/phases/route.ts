import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { apiErrorMessage } from '@/lib/apiError'
import { denyTeamRecord } from '@/lib/access'

export const runtime = 'nodejs'

const Schema = z.object({
  name: z.string().min(1),
  kind: z.enum(['VORBEREITUNG', 'AUFBAU', 'WETTKAMPF', 'UEBERGANG']),
  startDate: z.string(),
  endDate: z.string(),
  focus: z.string().nullable().optional(),
  intensity: z.enum(['LOW', 'MED', 'HIGH']).default('MED'),
})

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const denied = await denyTeamRecord('seasonPlan', params.id)
  if (denied) return denied
  try {
    const d = Schema.parse(await req.json())
    const count = await prisma.planPhase.count({ where: { seasonPlanId: params.id } })
    const created = await prisma.planPhase.create({
      data: {
        seasonPlanId: params.id,
        name: d.name,
        kind: d.kind,
        startDate: new Date(d.startDate),
        endDate: new Date(d.endDate),
        focus: d.focus ?? null,
        intensity: d.intensity,
        order: count,
      },
    })
    return NextResponse.json(created, { status: 201 })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}

export async function DELETE(req: Request) {
  try {
    const phaseId = new URL(req.url).searchParams.get('phaseId')
    if (!phaseId) return NextResponse.json({ error: 'phaseId fehlt' }, { status: 400 })
    await prisma.planPhase.delete({ where: { id: phaseId } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
