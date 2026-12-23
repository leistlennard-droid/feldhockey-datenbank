import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { apiErrorMessage } from '@/lib/apiError'
import { denySurveyTeam, newToken, teamPlayers } from '@/lib/surveyData'
import { readTimes, syncUnits, TrainingTimesSchema } from '@/lib/trainingTimes'

const Schema = z.object({
  wellnessEnabled: z.boolean().optional(),
  wellnessDays: z.array(z.number().int().min(1).max(7)).max(7).optional(),
  sessionFeedbackEnabled: z.boolean().optional(),
  trainingTimes: TrainingTimesSchema.optional(),
})

// Schalter, Wochentage und feste Trainingszeiten einer Mannschaft
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const denied = await denySurveyTeam(params.id)
  if (denied) return denied
  try {
    const d = Schema.parse(await req.json())
    const team = await prisma.team.findUnique({ where: { id: params.id }, select: { kind: true, trainingTimes: true, wellnessDays: true } })
    if (!team || team.kind !== 'PLAYERS') return NextResponse.json({ error: 'Mannschaft nicht gefunden.' }, { status: 404 })
    const days = d.wellnessDays && Array.from(new Set(d.wellnessDays)).sort()
    if (d.wellnessEnabled && (days ?? team.wellnessDays).length === 0) {
      return NextResponse.json({ error: 'Bitte zuerst mindestens einen Wochentag wählen.' }, { status: 400 })
    }
    await prisma.team.update({ where: { id: params.id }, data: { ...d, ...(days ? { wellnessDays: days } : {}) } })
    if (d.trainingTimes) await syncUnits(params.id, readTimes(team.trainingTimes), d.trainingTimes)
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}

// Links für alle Spieler anlegen, die noch keinen haben
export async function POST(_: Request, { params }: { params: { id: string } }) {
  const denied = await denySurveyTeam(params.id)
  if (denied) return denied
  try {
    const missing = (await teamPlayers(params.id)).filter((p) => !p.surveyAccess)
    const { count } = await prisma.surveyAccess.createMany({
      data: missing.map((p) => ({ playerId: p.id, token: newToken() })), skipDuplicates: true,
    })
    return NextResponse.json({ created: count })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
