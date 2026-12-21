import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { POSITION_VALUES } from '@/lib/labels'
import { canAccessTeam, getSession } from '@/lib/session'
import { scoutingTeamWhere } from '@/lib/team'
import { apiErrorMessage } from '@/lib/apiError'

const TargetSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  birthDate: z.string().optional().nullable(),
  position: z.enum(POSITION_VALUES),
  currentClub: z.string().min(1),
  status: z.enum(['OBSERVING', 'CONTACT', 'TALKING', 'OFFER_MADE', 'SIGNED', 'REJECTED', 'ARCHIVED']).default('OBSERVING'),
  fitScore: z.number().int().min(0).max(100).optional().nullable(),
  tier: z.enum(['SOFORT', 'PERSPEKTIVE', 'BEOBACHTEN']).nullable().optional(),
  priority: z.number().int().min(1).max(3).optional(),
  strengths: z.array(z.string()).default([]),
  weaknesses: z.array(z.string()).default([]),
  notes: z.string().optional().nullable(),
  teamId: z.string({ required_error: 'Bitte eine Mannschaft wählen.' }).min(1, 'Bitte eine Mannschaft wählen.'),
})

export async function GET() {
  const items = await prisma.scoutingTarget.findMany({
    where: scoutingTeamWhere(),
    orderBy: [{ status: 'asc' }, { fitScore: 'desc' }],
    include: { _count: { select: { reports: true } } },
  })
  return NextResponse.json(items)
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const data = TargetSchema.parse(body)
    if (!canAccessTeam(getSession(), data.teamId)) {
      return NextResponse.json({ error: 'Kein Zugriff auf diese Mannschaft.' }, { status: 403 })
    }
    const team = await prisma.team.findUnique({ where: { id: data.teamId }, select: { id: true } })
    if (!team) return NextResponse.json({ error: 'Mannschaft nicht gefunden.' }, { status: 400 })
    const created = await prisma.scoutingTarget.create({
      data: { ...data, birthDate: data.birthDate ? new Date(data.birthDate) : null },
    })
    return NextResponse.json(created, { status: 201 })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
