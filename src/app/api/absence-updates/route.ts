import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { syncPlayerStatusFromAbsences } from '@/lib/absenceSync'
import { getSession, canMedical } from '@/lib/session'
import { apiErrorMessage } from '@/lib/apiError'

const Schema = z.object({
  absenceId: z.string().min(1),
  date: z.string(),
  note: z.string().min(1),
  expectedReturn: z.string().nullable().optional(),
})

export async function POST(req: Request) {
  if (!canMedical(getSession()))
    return NextResponse.json({ error: 'Medizinische Daten: nur Physio/Admin.' }, { status: 403 })
  try {
    const d = Schema.parse(await req.json())
    const absence = await prisma.absence.findUnique({ where: { id: d.absenceId } })
    if (!absence) return NextResponse.json({ error: 'Ausfall nicht gefunden.' }, { status: 404 })

    const created = await prisma.absenceUpdate.create({
      data: {
        absenceId: d.absenceId,
        date: new Date(d.date),
        note: d.note,
        expectedReturn: d.expectedReturn ? new Date(d.expectedReturn) : null,
      },
    })

    // Neue Prognose im Verlaufseintrag → Ausfall-Prognose aktualisieren
    if (d.expectedReturn) {
      await prisma.absence.update({
        where: { id: d.absenceId },
        data: { expectedReturn: new Date(d.expectedReturn) },
      })
    }
    await syncPlayerStatusFromAbsences(absence.playerId)

    return NextResponse.json(created, { status: 201 })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
