import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { getSession, canEdit } from '@/lib/session'
import { syncPlayerStatusFromAbsences } from '@/lib/absenceSync'
import { playerTeamIds } from '@/lib/playerTeams'
import { notifyByRoleTeam } from '@/lib/push'
import { apiErrorMessage } from '@/lib/apiError'

export const runtime = 'nodejs'

// Trainer meldet eine Beschwerde → Physio-Triage. Legt einen Ausfall in der
// Stufe "GEMELDET" an (ohne Diagnose) und benachrichtigt Physio/Admin.
const Schema = z.object({
  playerId: z.string().min(1),
  complaint: z.string().min(1).max(1000),
})

export async function POST(req: Request) {
  const s = getSession()
  if (!canEdit(s)) {
    return NextResponse.json({ error: 'Keine Berechtigung.' }, { status: 403 })
  }
  try {
    const d = Schema.parse(await req.json())
    const player = await prisma.player.findUnique({
      where: { id: d.playerId },
      select: { firstName: true, lastName: true, teamId: true, extraTeamIds: true },
    })
    if (!player) return NextResponse.json({ error: 'Spielerin nicht gefunden.' }, { status: 404 })

    const created = await prisma.absence.create({
      data: {
        playerId: d.playerId,
        type: 'INJURY',
        startDate: new Date(),
        rtpStage: 'GEMELDET',
        trainingCleared: false,
        // Diagnose bleibt leer — Physio ergänzt; die Meldung als Koordinationsnotiz:
        messages: {
          create: {
            authorName: s!.name,
            authorRole: s!.role,
            body: `Beschwerde gemeldet: ${d.complaint}`,
          },
        },
      },
    })
    await syncPlayerStatusFromAbsences(d.playerId)

    const name = `${player.firstName} ${player.lastName}`
    await notifyByRoleTeam(['PHYSIO', 'ADMIN'], playerTeamIds(player), {
      title: '🩺 Neue Beschwerde',
      body: `${s!.name} meldet: ${name} — ${d.complaint.slice(0, 80)}`,
      url: '/dashboard',
    })
    return NextResponse.json(created, { status: 201 })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
