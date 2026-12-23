import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { apiErrorMessage } from '@/lib/apiError'
import { denySurveyTeam } from '@/lib/surveyData'
import { TimeSchema } from '@/lib/trainingTimes'

const Schema = z.object({
  kind: z.enum(['unit', 'game']),
  feedback: z.boolean().nullable().optional(), // null = wie Mannschaft
  cancelled: z.boolean().optional(),
  startTime: TimeSchema.optional(),
  endTime: TimeSchema.optional(),
})

// Einzelnen Termin umstellen: Fragebogen an/aus, fällt aus, Uhrzeit
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    const { kind, feedback, ...rest } = Schema.parse(await req.json())
    const where = { id: params.id }
    const select = { teamId: true }
    const rec = kind === 'unit'
      ? await prisma.trainingUnit.findUnique({ where, select })
      : await prisma.lineup.findUnique({ where, select })
    if (!rec) return NextResponse.json({ error: 'Termin nicht gefunden.' }, { status: 404 })
    const denied = await denySurveyTeam(rec.teamId)
    if (denied) return denied
    if (rest.startTime && rest.endTime && rest.endTime <= rest.startTime) {
      return NextResponse.json({ error: 'Das Ende muss nach dem Beginn liegen.' }, { status: 400 })
    }
    if (kind === 'unit') await prisma.trainingUnit.update({ where, data: { feedback, ...rest } })
    else await prisma.lineup.update({ where, data: { feedback } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
