import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { apiErrorMessage } from '@/lib/apiError'
import { getSession } from '@/lib/session'
import { denySurveyPlayer, newToken, withdrawOps } from '@/lib/surveyData'
import { playerTeamIds } from '@/lib/playerTeams'
import { questionsToAgree } from '@/lib/surveyQuestions'

const Schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('create') }),
  z.object({ action: z.literal('renew') }), // alter Link gilt ab sofort nicht mehr
  z.object({ action: z.literal('lock'), locked: z.boolean() }),
  z.object({ action: z.literal('withdraw') }), // Widerruf über das Trainerteam (z.B. durch Eltern)
  z.object({ action: z.literal('guardian'), confirmed: z.boolean() }),
  z.object({ action: z.literal('guardianQuestions') }), // Eltern haben auch den neuen Fragen zugestimmt
])

// Persönlichen Link verwalten und das Elternformular abhaken
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const denied = await denySurveyPlayer(params.id)
  if (denied) return denied
  const playerId = params.id
  try {
    const d = Schema.parse(await req.json())
    if (d.action === 'create') {
      await prisma.surveyAccess.upsert({ where: { playerId }, create: { playerId, token: newToken() }, update: {} })
    } else if (d.action === 'renew') {
      // Geräte, die über den alten Link angemeldet wurden, bekommen nichts mehr
      await prisma.$transaction([
        prisma.surveyAccess.update({ where: { playerId }, data: { token: newToken(), locked: false } }),
        prisma.pushSubscription.deleteMany({ where: { playerId, userId: null } }),
        prisma.pushSubscription.updateMany({ where: { playerId }, data: { playerId: null } }),
      ])
    } else if (d.action === 'withdraw') {
      await prisma.$transaction(withdrawOps(playerId))
    } else if (d.action === 'lock') {
      await prisma.surveyAccess.update({ where: { playerId }, data: { locked: d.locked } })
    } else {
      // Das Formular nennt alle aktuellen Fragen der Mannschaften
      const player = await prisma.player.findUniqueOrThrow({ where: { id: playerId }, select: { teamId: true, extraTeamIds: true } })
      const teams = await prisma.team.findMany({ where: { id: { in: playerTeamIds(player) } }, select: { surveyQuestions: true, archived: true } })
      const given = {
        guardianConsentAt: new Date(), guardianConsentBy: getSession()?.name ?? null,
        guardianQuestions: questionsToAgree(teams).map((q) => q.key),
      }
      await prisma.surveyAccess.update({
        where: { playerId },
        data: d.action === 'guardianQuestions' || d.confirmed
          ? given
          : { guardianConsentAt: null, guardianConsentBy: null, guardianQuestions: [] },
      })
    }
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
