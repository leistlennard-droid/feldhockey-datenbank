import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { apiErrorMessage } from '@/lib/apiError'
import { getSession, isAdmin } from '@/lib/session'
import { denyTeam } from '@/lib/access'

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
  showSubTeam: z.boolean().optional(),
  showTrainingGroup: z.boolean().optional(),
  showCoachScore: z.boolean().optional(),
})

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const denied = denyTeam(params.id)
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

// Standard: blockt, wenn noch Spielerinnen im Team sind.
// ?force=true → Team inkl. aller Spielerinnen & deren Daten endgültig löschen.
export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  if (!isAdmin(getSession())) {
    return NextResponse.json({ error: 'Nur Admins dürfen Mannschaften löschen.' }, { status: 403 })
  }
  try {
    const force = new URL(req.url).searchParams.get('force') === 'true'
    const count = await prisma.player.count({ where: { teamId: params.id } })
    if (count > 0 && !force) {
      return NextResponse.json(
        { error: `Team hat noch ${count} Spielerin(nen). Mit „endgültig löschen" inkl. Spielerinnen entfernen oder Spielerinnen verschieben.` },
        { status: 400 },
      )
    }
    await prisma.team.delete({ where: { id: params.id } })
    return NextResponse.json({ ok: true, deletedPlayers: count })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
