import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { canAccessTeam, getSession } from '@/lib/session'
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
      select: { id: true, teamId: true },
    })
    const s = getSession()
    if (target && (target.teamId != null ? !canAccessTeam(s, target.teamId) : s?.teams !== '*')) {
      return NextResponse.json({ error: 'Target nicht gefunden.' }, { status: 404 })
    }
    if (!target) return NextResponse.json({ error: 'Target nicht gefunden.' }, { status: 404 })

    const cats = [d.sTechnique, d.sTactics, d.sAthletic, d.sMentality, d.sGame].filter(
      (v): v is number => typeof v === 'number',
    )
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
        sTechnique: d.sTechnique ?? null,
        sTactics: d.sTactics ?? null,
        sAthletic: d.sAthletic ?? null,
        sMentality: d.sMentality ?? null,
        sGame: d.sGame ?? null,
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
