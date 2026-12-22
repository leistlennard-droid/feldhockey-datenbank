import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { syncPlayerStatusFromAbsences } from '@/lib/absenceSync'
import { getSession, canMedical } from '@/lib/session'
import { playerTeamIds } from '@/lib/playerTeams'
import { notifyByRoleTeam } from '@/lib/push'
import { apiErrorMessage } from '@/lib/apiError'

const NO_MEDICAL = NextResponse.json(
  { error: 'Medizinische Daten: nur Physio/Admin.' },
  { status: 403 },
)

const PatchSchema = z.object({
  type: z.enum(['INJURY', 'ILLNESS', 'SUSPENSION', 'TREATMENT', 'PERSONAL', 'OTHER']).optional(),
  startDate: z.string().optional(),
  expectedReturn: z.string().nullable().optional(),
  actualReturn: z.string().nullable().optional(),
  diagnosis: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  bodyRegion: z.string().nullable().optional(),
  bodySide: z.string().nullable().optional(),
  // Reha-Handoff
  rtpStage: z.enum(['GEMELDET', 'PAUSE', 'REHA_INDIV', 'TEAM_MOD', 'FULL', 'MATCH_FIT']).nullable().optional(),
  trainingCleared: z.boolean().optional(),
  restrictions: z.string().nullable().optional(),
})

const DATE = new Set(['startDate', 'expectedReturn', 'actualReturn'])

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  if (!canMedical(getSession())) return NO_MEDICAL
  try {
    const body = await req.json()
    const d = PatchSchema.parse(body)
    const before = await prisma.absence.findUnique({
      where: { id: params.id },
      include: { player: { select: { firstName: true, lastName: true, teamId: true, extraTeamIds: true } } },
    })
    const data: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(d)) {
      if (DATE.has(k)) data[k] = v ? new Date(v as string) : null
      else data[k] = v
    }
    const updated = await prisma.absence.update({ where: { id: params.id }, data })
    await syncPlayerStatusFromAbsences(updated.playerId)

    // Handoff-Push an Trainer: bei neuer Freigabe oder Spielfit-Status
    if (before) {
      const name = `${before.player.firstName} ${before.player.lastName}`
      const nowCleared = d.trainingCleared === true && !before.trainingCleared
      const nowFit = d.rtpStage === 'MATCH_FIT' && before.rtpStage !== 'MATCH_FIT'
      if (nowCleared || nowFit) {
        await notifyByRoleTeam(['COACH', 'VIEWER'], playerTeamIds(before.player), {
          title: '🟢 Trainingsfreigabe',
          body: `${name} ist ${nowFit ? 'wieder spielfit' : 'fürs Mannschaftstraining freigegeben'}.`,
          url: '/dashboard',
        })
      }
    }
    return NextResponse.json(updated)
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  if (!canMedical(getSession())) return NO_MEDICAL
  try {
    const deleted = await prisma.absence.delete({ where: { id: params.id } })
    await syncPlayerStatusFromAbsences(deleted.playerId)
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
