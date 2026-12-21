import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { apiErrorMessage } from '@/lib/apiError'
import { POSITION_VALUES } from '@/lib/labels'
import { formatTeamLabel } from '@/lib/team'
import { denyPlayer, denyTeam } from '@/lib/access'

export async function GET(_: Request, { params }: { params: { id: string } }) {
  const denied = await denyPlayer(params.id)
  if (denied) return denied
  const player = await prisma.player.findUnique({
    where: { id: params.id },
    include: {
      team: true,
      anthropometry: { orderBy: { measuredAt: 'desc' } },
      athleticTests: { orderBy: { testedAt: 'desc' } },
      gameStats: { orderBy: { date: 'desc' } },
      conversations: { orderBy: { date: 'desc' }, include: { ledBy: true } },
      characterRatings: { orderBy: { ratedAt: 'desc' } },
      trainingPlans: { orderBy: { startDate: 'desc' } },
      notes: { orderBy: { updatedAt: 'desc' } },
    },
  })
  if (!player) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json(player)
}

const PlayerPatchSchema = z.object({
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
  birthDate: z.string().optional(),
  position: z.enum(POSITION_VALUES).optional(),
  altPosition: z.enum(POSITION_VALUES).nullable().optional(),
  jerseyNumber: z.number().int().nullable().optional(),
  subTeam: z.string().nullable().optional(),
  trainingGroup: z.string().nullable().optional(),
  dominantHand: z.enum(['LEFT', 'RIGHT']).optional(),
  stickLength: z.number().nullable().optional(),
  phone: z.string().nullable().optional(),
  isCaptain: z.boolean().optional(),
  status: z.enum(['AVAILABLE', 'INJURED', 'ILL', 'RETURNING', 'SUSPENDED', 'INACTIVE']).optional(),
  statusUntil: z.string().nullable().optional(),
  statusNote: z.string().nullable().optional(),
  needsAttention: z.boolean().optional(),
  attentionNote: z.string().nullable().optional(),
  leftReason: z.string().nullable().optional(),
  teamId: z.string().min(1).optional(),
})

const DATE_FIELDS = new Set(['birthDate', 'statusUntil'])

// Vereinheitlicht einen Wert zu einem String (oder null) für Vergleich & Audit-Speicherung.
function norm(field: string, value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null
  if (DATE_FIELDS.has(field)) return new Date(value as string).toISOString().slice(0, 10)
  if (typeof value === 'boolean') return value ? 'true' : 'false'
  return String(value)
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const denied = await denyPlayer(params.id)
  if (denied) return denied
  try {
    const body = await req.json()
    const data = PlayerPatchSchema.parse(body)

    const current = await prisma.player.findUnique({ where: { id: params.id } })
    if (data.teamId) {
      const deniedTeam = denyTeam(data.teamId)
      if (deniedTeam) return deniedTeam
    }
    if (!current) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    // Diff: nur tatsächlich geänderte Felder protokollieren
    const audits: { field: string; oldValue: string | null; newValue: string | null }[] = []
    for (const [field, newRaw] of Object.entries(data)) {
      const before = norm(field, (current as Record<string, unknown>)[field])
      const after = norm(field, newRaw)
      if (before !== after) audits.push({ field, oldValue: before, newValue: after })
    }

    const { birthDate, statusUntil, ...rest } = data
    const updateData: Record<string, unknown> = {
      ...rest,
      ...(birthDate !== undefined ? { birthDate: new Date(birthDate) } : {}),
      ...(statusUntil !== undefined
        ? { statusUntil: statusUntil ? new Date(statusUntil) : null }
        : {}),
    }
    // Reaktivierung: Status zurück auf aktiv → Austrittsdatum/-grund leeren
    if (data.status && data.status !== 'INACTIVE') {
      updateData.leftAt = null
      updateData.leftReason = null
    }

    const [updated] = await prisma.$transaction([
      prisma.player.update({ where: { id: params.id }, data: updateData }),
      ...(audits.length
        ? [
            prisma.playerAudit.createMany({
              data: audits.map((a) => ({ ...a, playerId: params.id })),
            }),
          ]
        : []),
    ])

    // Teamwechsel → Zugehörigkeits-Historie fortschreiben
    if (data.teamId && data.teamId !== current.teamId) {
      const newTeam = await prisma.team.findUnique({ where: { id: data.teamId } })
      const now = new Date()
      await prisma.teamMembership.updateMany({
        where: { playerId: params.id, toDate: null },
        data: { toDate: now },
      })
      if (newTeam) {
        await prisma.teamMembership.create({
          data: {
            playerId: params.id,
            teamId: newTeam.id,
            teamLabel: formatTeamLabel(newTeam),
            fromDate: now,
          },
        })
      }
    }

    return NextResponse.json(updated)
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}

// Archivieren (Soft-Delete): Spielerin → "inaktiv" + Austrittsdatum + Grund.
// Tests, Gespräche, Ausfälle & Verlauf bleiben erhalten.
// ?hard=true → endgültiges Löschen inkl. aller verknüpften Daten.
// Grund per Query (?reason=) oder JSON-Body { reason }.
export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  const denied = await denyPlayer(params.id)
  if (denied) return denied
  try {
    const url = new URL(req.url)
    const hard = url.searchParams.get('hard') === 'true'
    let reason = url.searchParams.get('reason') || null
    if (!reason) {
      try {
        const body = await req.json()
        if (body && typeof body.reason === 'string') reason = body.reason
      } catch {}
    }

    if (hard) {
      await prisma.player.delete({ where: { id: params.id } })
      return NextResponse.json({ ok: true, hard: true })
    }
    const updated = await prisma.player.update({
      where: { id: params.id },
      data: { status: 'INACTIVE', leftAt: new Date(), leftReason: reason },
    })
    return NextResponse.json({ ok: true, softDeleted: true, player: updated })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
