import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { apiErrorMessage } from '@/lib/apiError'
import { dayToDate } from '@/lib/survey'
import { denySurveyTeam } from '@/lib/surveyData'
import { TimeSchema } from '@/lib/trainingTimes'

const Schema = z
  .object({
    teamId: z.string(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Bitte ein gültiges Datum wählen.'),
    startTime: TimeSchema,
    endTime: TimeSchema,
    focus: z.string().trim().max(100).nullable().optional(),
  })
  .refine((d) => d.endTime > d.startTime, 'Das Ende muss nach dem Beginn liegen.')

// Extratermin außerhalb der festen Trainingszeiten
export async function POST(req: Request) {
  try {
    const d = Schema.parse(await req.json())
    const denied = await denySurveyTeam(d.teamId)
    if (denied) return denied
    const u = await prisma.trainingUnit.create({
      data: { teamId: d.teamId, date: dayToDate(d.date), startTime: d.startTime, endTime: d.endTime, focus: d.focus || null },
    })
    return NextResponse.json({ id: u.id }, { status: 201 })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
