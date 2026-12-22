import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { COACH_ROLE_VALUES, POSITION_VALUES } from '@/lib/labels'
import { canAccessScoutingTarget, denyStaffAwareTeam } from '@/lib/access'
import { apiErrorMessage } from '@/lib/apiError'

const TargetPatchSchema = z.object({
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
  birthDate: z.string().nullable().optional(),
  position: z.enum(POSITION_VALUES).optional(),
  currentClub: z.string().min(1).optional(),
  status: z.enum(['OBSERVING', 'CONTACT', 'TALKING', 'OFFER_MADE', 'SIGNED', 'REJECTED', 'ARCHIVED']).optional(),
  fitScore: z.number().int().min(0).max(100).nullable().optional(),
  tier: z.enum(['SOFORT', 'PERSPEKTIVE', 'BEOBACHTEN']).nullable().optional(),
  priority: z.number().int().min(1).max(3).optional(),
  strengths: z.array(z.string()).optional(),
  weaknesses: z.array(z.string()).optional(),
  notes: z.string().nullable().optional(),
  inClub: z.boolean().optional(),
  coachRole: z.enum(COACH_ROLE_VALUES).nullable().optional(),
  license: z.string().trim().nullable().optional(),
  targetTeam: z.string().trim().nullable().optional(),
  availableFrom: z.string().nullable().optional(),
  contact: z.string().trim().nullable().optional(),
  experience: z.string().trim().nullable().optional(),
  conditions: z.string().trim().nullable().optional(),
  teamId: z.string().min(1, 'Bitte eine Mannschaft wählen.').optional(),
})

const DATE_FIELDS = new Set(['birthDate', 'availableFrom'])

function norm(field: string, value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null
  if (Array.isArray(value)) return value.length ? value.join(', ') : null
  if (DATE_FIELDS.has(field)) return new Date(value as string).toISOString().slice(0, 10)
  if (typeof value === 'boolean') return value ? 'true' : 'false'
  return String(value)
}

export async function GET(_: Request, { params }: { params: { id: string } }) {
  const target = await prisma.scoutingTarget.findUnique({
    where: { id: params.id },
    include: {
      reports: { orderBy: { date: 'desc' }, include: { scout: { select: { name: true } } } },
      audits: { orderBy: { changedAt: 'desc' }, take: 50 },
    },
  })
  if (!target || !(await canAccessScoutingTarget(target.id))) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  return NextResponse.json(target)
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    const body = await req.json()
    const data = TargetPatchSchema.parse(body)

    const current = await prisma.scoutingTarget.findUnique({
      where: { id: params.id },
      include: { team: { select: { kind: true } } },
    })
    if (!current || !(await canAccessScoutingTarget(current.id))) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }
    if (data.inClub && current.team?.kind !== 'STAFF') {
      return NextResponse.json({ error: 'Nur für den Trainer-Bereich.' }, { status: 400 })
    }
    if (data.teamId !== undefined && data.teamId !== current.teamId) {
      const denied = await denyStaffAwareTeam(data.teamId)
      if (denied) return denied
      // Trainerkandidaten und Spielerinnen haben verschiedene Felder und Berichte
      const next = await prisma.team.findUnique({ where: { id: data.teamId }, select: { kind: true } })
      if (!next) return NextResponse.json({ error: 'Mannschaft nicht gefunden.' }, { status: 400 })
      if (next.kind !== (current.team?.kind ?? 'PLAYERS')) {
        return NextResponse.json(
          { error: 'Zwischen Trainer- und Spielerinnen-Scouting kann nicht verschoben werden.' },
          { status: 400 },
        )
      }
    }

    const audits: { field: string; oldValue: string | null; newValue: string | null }[] = []
    for (const [field, newRaw] of Object.entries(data)) {
      const before = norm(field, (current as Record<string, unknown>)[field])
      const after = norm(field, newRaw)
      if (before !== after) audits.push({ field, oldValue: before, newValue: after })
    }

    const { birthDate, availableFrom, ...rest } = data
    const updateData = {
      ...rest,
      ...(birthDate !== undefined
        ? { birthDate: birthDate ? new Date(birthDate) : null }
        : {}),
      ...(availableFrom !== undefined
        ? { availableFrom: availableFrom ? new Date(availableFrom) : null }
        : {}),
    }

    const [updated] = await prisma.$transaction([
      prisma.scoutingTarget.update({ where: { id: params.id }, data: updateData }),
      ...(audits.length
        ? [
            prisma.scoutingAudit.createMany({
              data: audits.map((a) => ({ ...a, targetId: params.id })),
            }),
          ]
        : []),
    ])

    return NextResponse.json(updated)
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  try {
    const current = await prisma.scoutingTarget.findUnique({
      where: { id: params.id },
      select: { id: true },
    })
    if (!current || !(await canAccessScoutingTarget(current.id))) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }
    await prisma.scoutingTarget.delete({ where: { id: params.id } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
