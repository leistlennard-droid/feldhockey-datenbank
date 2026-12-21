import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { syncPlayerStatusFromAbsences } from '@/lib/absenceSync'
import { getSession, canMedical } from '@/lib/session'
import { apiErrorMessage } from '@/lib/apiError'

const NO_MEDICAL = NextResponse.json(
  { error: 'Medizinische Daten: nur Physio/Admin.' },
  { status: 403 },
)

const AbsenceSchema = z.object({
  playerId: z.string().min(1),
  type: z.enum(['INJURY', 'ILLNESS', 'SUSPENSION', 'TREATMENT', 'PERSONAL', 'OTHER']).default('INJURY'),
  startDate: z.string(),
  expectedReturn: z.string().nullable().optional(),
  actualReturn: z.string().nullable().optional(),
  diagnosis: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  bodyRegion: z.string().nullable().optional(),
  bodySide: z.string().nullable().optional(),
})

export async function GET(req: Request) {
  const url = new URL(req.url)
  const playerId = url.searchParams.get('playerId')
  const items = await prisma.absence.findMany({
    where: playerId ? { playerId } : {},
    orderBy: { startDate: 'desc' },
  })
  // Nicht-Medizinern klinische Details (Diagnose/Notizen) ausblenden;
  // Reha-Handoff-Felder (Stufe, Freigabe, Einschränkungen) bleiben sichtbar.
  if (!canMedical(getSession())) {
    return NextResponse.json(
      items.map(({ diagnosis, notes, ...rest }) => rest),
    )
  }
  return NextResponse.json(items)
}

export async function POST(req: Request) {
  if (!canMedical(getSession())) return NO_MEDICAL
  try {
    const body = await req.json()
    const d = AbsenceSchema.parse(body)
    const created = await prisma.absence.create({
      data: {
        playerId: d.playerId,
        type: d.type,
        startDate: new Date(d.startDate),
        expectedReturn: d.expectedReturn ? new Date(d.expectedReturn) : null,
        actualReturn: d.actualReturn ? new Date(d.actualReturn) : null,
        diagnosis: d.diagnosis ?? null,
        notes: d.notes ?? null,
        bodyRegion: d.bodyRegion ?? null,
        bodySide: d.bodySide ?? null,
      },
    })
    await syncPlayerStatusFromAbsences(d.playerId)
    return NextResponse.json(created, { status: 201 })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
