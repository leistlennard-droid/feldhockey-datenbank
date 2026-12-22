import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { inTeams } from '@/lib/playerTeams'
import { z } from 'zod'
import { apiErrorMessage } from '@/lib/apiError'
import { getSession, isAdmin } from '@/lib/session'
import { denyStaffAwareTeam } from '@/lib/access'

const TeamPatchSchema = z.object({
  name: z.string().trim().min(1).optional(),
  // leerer String oder null = Saison entfernen
  season: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((v) => (v === undefined ? undefined : v ? v : null)),
  category: z.string().trim().min(1).optional(),
  seasonType: z.enum(['FELD', 'HALLE']).nullable().optional(),
  archived: z.boolean().optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).nullable().optional(),
  showSubTeam: z.boolean().optional(),
  showTrainingGroup: z.boolean().optional(),
  showCoachScore: z.boolean().optional(),
})

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const denied = await denyStaffAwareTeam(params.id)
  if (denied) return denied
  try {
    const body = await req.json()
    const data = TeamPatchSchema.parse(body)
    const updated = await prisma.team.update({ where: { id: params.id }, data })
    return NextResponse.json(updated)
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}

// Blockt, solange noch Spielerinnen (auch archivierte) im Team sind: deren
// Historie (Tests, Gespräche, Verletzungen) darf nicht mit dem Team verschwinden.
// Alte Mannschaften stattdessen archivieren oder Spielerinnen vorher verschieben.
export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  if (!isAdmin(getSession())) {
    return NextResponse.json({ error: 'Nur Admins dürfen Mannschaften löschen.' }, { status: 403 })
  }
  try {
    const count = await prisma.player.count({ where: inTeams(params.id) })
    if (count > 0) {
      return NextResponse.json(
        {
          error: `Mannschaft hat noch ${count} Spielerin(nen). Bitte archivieren oder die Spielerinnen im Kader in eine andere Mannschaft verschieben.`,
        },
        { status: 400 },
      )
    }
    // Sonst würden die Kandidaten ohne Mannschaft im Spielerinnen-Scouting auftauchen
    const candidates = await prisma.scoutingTarget.count({
      where: { teamId: params.id, team: { kind: 'STAFF' } },
    })
    if (candidates > 0) {
      return NextResponse.json(
        { error: `Hier sind noch ${candidates} Trainer oder Kandidaten gespeichert. Bitte archivieren oder die Einträge vorher löschen.` },
        { status: 400 },
      )
    }
    await prisma.team.delete({ where: { id: params.id } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
