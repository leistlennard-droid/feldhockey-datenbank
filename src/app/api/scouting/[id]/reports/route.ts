import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { canAccessScoutingTarget } from '@/lib/access'
import { COACH_OCCASION_VALUES } from '@/lib/labels'
import { apiErrorMessage } from '@/lib/apiError'

const score = z.number().int().min(1).max(10).nullable().optional()

const ReportSchema = z.object({
  date: z.string(),
  context: z.string().min(1),
  sTechnique: score,
  sTactics: score,
  sAthletic: score,
  sMentality: score,
  sGame: score,
  cTraining: score,
  cTactics: score,
  cCoaching: score,
  cLeadership: score,
  cCommunication: score,
  cDevelopment: score,
  cFit: score,
  occasion: z.enum(COACH_OCCASION_VALUES).nullable().optional(),
  recommendation: z.enum(['SIGN', 'WATCH', 'REJECT']).nullable().optional(),
  rating: z.number().min(1).max(10).optional(), // Fallback, falls keine Kategorien
  notes: z.string().default(''),
  strengths: z.string().nullable().optional(),
  weaknesses: z.string().nullable().optional(),
  scoutId: z.string().nullable().optional(),
})

export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    const d = ReportSchema.parse(await req.json())

    const target = await prisma.scoutingTarget.findUnique({
      where: { id: params.id },
      select: { id: true, team: { select: { kind: true } } },
    })
    if (!target || !(await canAccessScoutingTarget(target.id)))
      return NextResponse.json({ error: 'Target nicht gefunden.' }, { status: 404 })

    // Trainerkandidaten haben ein eigenes Bewertungsraster
    const staff = target.team?.kind === 'STAFF'
    const scores = staff
      ? {
          cTraining: d.cTraining ?? null,
          cTactics: d.cTactics ?? null,
          cCoaching: d.cCoaching ?? null,
          cLeadership: d.cLeadership ?? null,
          cCommunication: d.cCommunication ?? null,
          cDevelopment: d.cDevelopment ?? null,
          cFit: d.cFit ?? null,
        }
      : {
          sTechnique: d.sTechnique ?? null,
          sTactics: d.sTactics ?? null,
          sAthletic: d.sAthletic ?? null,
          sMentality: d.sMentality ?? null,
          sGame: d.sGame ?? null,
        }
    const cats = Object.values(scores).filter((v): v is number => v !== null)
    const rating =
      cats.length > 0
        ? Math.round((cats.reduce((s, v) => s + v, 0) / cats.length) * 10) / 10
        : d.rating
    if (rating == null) {
      return NextResponse.json(
        { error: 'Mindestens eine Kategorie oder ein Gesamt-Rating angeben.' },
        { status: 400 },
      )
    }

    const created = await prisma.scoutingReport.create({
      data: {
        targetId: params.id,
        date: new Date(d.date),
        context: d.context,
        rating,
        ...scores,
        occasion: staff ? d.occasion ?? null : null,
        recommendation: d.recommendation ?? null,
        notes: d.notes,
        strengths: d.strengths ?? null,
        weaknesses: d.weaknesses ?? null,
        scoutId: d.scoutId ?? null,
      },
    })
    return NextResponse.json(created, { status: 201 })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
