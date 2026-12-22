import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { apiErrorMessage } from '@/lib/apiError'
import { getTeams } from '@/lib/team'
import { getSession, isAdmin } from '@/lib/session'

// Saison ist optional: leer/fehlend → null (Mannschaft ohne Saison).
const optionalSeason = z
  .string()
  .trim()
  .nullish()
  .transform((v) => (v ? v : null))

const TeamSchema = z.object({
  name: z.string().trim().min(1),
  season: optionalSeason,
  category: z.string().trim().min(1),
  seasonType: z.enum(['FELD', 'HALLE']).nullish().transform((v) => v ?? null),
  kind: z.enum(['PLAYERS', 'STAFF']).default('PLAYERS'), // STAFF = Trainer-Scouting
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).nullable().optional(),
})

export async function GET() {
  return NextResponse.json(await getTeams())
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const data = TeamSchema.parse(body)
    if (data.kind === 'STAFF' && !isAdmin(getSession())) {
      return NextResponse.json({ error: 'Trainer-Scouting können nur Admins anlegen.' }, { status: 403 })
    }
    // Der Unique-Index greift bei leeren Feldern nicht (NULL ≠ NULL) → selbst prüfen.
    if (data.season === null || data.seasonType === null) {
      const dup = await prisma.team.findFirst({
        where: { category: data.category, name: data.name, seasonType: data.seasonType, season: data.season },
        select: { id: true },
      })
      if (dup) {
        return NextResponse.json(
          { error: 'Diese Mannschaft gibt es bereits.' },
          { status: 400 },
        )
      }
    }
    const created = await prisma.team.create({ data })
    return NextResponse.json(created, { status: 201 })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
