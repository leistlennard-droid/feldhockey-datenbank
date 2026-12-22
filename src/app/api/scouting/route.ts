import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { COACH_ROLE_VALUES, POSITION_VALUES } from '@/lib/labels'
import { denyStaffAwareTeam } from '@/lib/access'
import { scoutingTeamWhere } from '@/lib/team'
import { apiErrorMessage } from '@/lib/apiError'

const TargetSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  birthDate: z.string().optional().nullable(),
  position: z.enum(POSITION_VALUES).default('UNKNOWN'), // Trainerkandidaten haben keine
  currentClub: z.string().min(1),
  status: z.enum(['OBSERVING', 'CONTACT', 'TALKING', 'OFFER_MADE', 'SIGNED', 'REJECTED', 'ARCHIVED']).default('OBSERVING'),
  fitScore: z.number().int().min(0).max(100).optional().nullable(),
  tier: z.enum(['SOFORT', 'PERSPEKTIVE', 'BEOBACHTEN']).nullable().optional(),
  priority: z.number().int().min(1).max(3).optional(),
  strengths: z.array(z.string()).default([]),
  weaknesses: z.array(z.string()).default([]),
  notes: z.string().optional().nullable(),
  inClub: z.boolean().default(false), // nur Trainer: gehört schon zum eigenen Team
  coachRole: z.enum(COACH_ROLE_VALUES).nullable().optional(),
  license: z.string().trim().nullable().optional(),
  targetTeam: z.string().trim().nullable().optional(),
  availableFrom: z.string().nullable().optional(),
  contact: z.string().trim().nullable().optional(),
  experience: z.string().trim().nullable().optional(),
  conditions: z.string().trim().nullable().optional(),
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
    const denied = await denyStaffAwareTeam(data.teamId)
    if (denied) return denied
    const team = await prisma.team.findUnique({ where: { id: data.teamId }, select: { id: true, kind: true } })
    if (!team) return NextResponse.json({ error: 'Mannschaft nicht gefunden.' }, { status: 400 })
    if (team.kind === 'STAFF' && !data.coachRole) {
      return NextResponse.json({ error: 'Bitte eine Rolle wählen.' }, { status: 400 })
    }
    const created = await prisma.scoutingTarget.create({
      data: {
        ...data,
        inClub: team.kind === 'STAFF' && data.inClub,
        birthDate: data.birthDate ? new Date(data.birthDate) : null,
        availableFrom: data.availableFrom ? new Date(data.availableFrom) : null,
      },
    })
    return NextResponse.json(created, { status: 201 })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
