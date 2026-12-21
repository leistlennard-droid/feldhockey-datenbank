import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { POSITION_VALUES } from '@/lib/labels'
import { canAccessTeam, getSession } from '@/lib/session'
import { apiErrorMessage } from '@/lib/apiError'

// Alt-Einträge ohne Mannschaft sieht nur, wer alle Teams sehen darf (Admin),
// damit niemand Scouting einer fremden Mannschaft zu Gesicht bekommt.
function canAccessTarget(teamId: string | null): boolean {
  const s = getSession()
  return teamId == null ? !!s && s.teams === '*' : canAccessTeam(s, teamId)
}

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
  teamId: z.string().min(1, 'Bitte eine Mannschaft wählen.').optional(),
})

const DATE_FIELDS = new Set(['birthDate'])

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
      reports: { orderBy: { date: 'desc' }, include: { scout: true } },
      audits: { orderBy: { changedAt: 'desc' }, take: 50 },
    },
  })
  if (!target || !canAccessTarget(target.teamId)) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }
  return NextResponse.json(target)
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    const body = await req.json()
    const data = TargetPatchSchema.parse(body)

    const current = await prisma.scoutingTarget.findUnique({ where: { id: params.id } })
    if (!current || !canAccessTarget(current.teamId)) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }
    if (data.teamId !== undefined && !canAccessTeam(getSession(), data.teamId)) {
      return NextResponse.json({ error: 'Kein Zugriff auf diese Mannschaft.' }, { status: 403 })
    }

    const audits: { field: string; oldValue: string | null; newValue: string | null }[] = []
    for (const [field, newRaw] of Object.entries(data)) {
      const before = norm(field, (current as Record<string, unknown>)[field])
      const after = norm(field, newRaw)
      if (before !== after) audits.push({ field, oldValue: before, newValue: after })
    }

    const { birthDate, ...rest } = data
    const updateData = {
      ...rest,
      ...(birthDate !== undefined
        ? { birthDate: birthDate ? new Date(birthDate) : null }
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
      select: { teamId: true },
    })
    if (!current || !canAccessTarget(current.teamId)) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 })
    }
    await prisma.scoutingTarget.delete({ where: { id: params.id } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
