import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { getSession, canEdit } from '@/lib/session'
import { playerTeamIds } from '@/lib/playerTeams'
import { notifyByRoleTeam } from '@/lib/push'
import { apiErrorMessage } from '@/lib/apiError'

export const runtime = 'nodejs'

const Schema = z.object({ body: z.string().min(1).max(2000) })

export async function GET(_: Request, { params }: { params: { id: string } }) {
  const list = await prisma.absenceMessage.findMany({
    where: { absenceId: params.id },
    orderBy: { createdAt: 'asc' },
  })
  return NextResponse.json(list)
}

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const s = getSession()
  if (!canEdit(s)) {
    return NextResponse.json({ error: 'Keine Berechtigung.' }, { status: 403 })
  }
  try {
    const d = Schema.parse(await req.json())
    const abs = await prisma.absence.findUnique({
      where: { id: params.id },
      include: { player: { select: { firstName: true, lastName: true, teamId: true, extraTeamIds: true } } },
    })
    if (!abs) return NextResponse.json({ error: 'Nicht gefunden.' }, { status: 404 })

    const created = await prisma.absenceMessage.create({
      data: {
        absenceId: params.id,
        authorName: s!.name,
        authorRole: s!.role,
        body: d.body,
      },
    })

    // Push an die jeweils andere Seite
    const name = `${abs.player.firstName} ${abs.player.lastName}`
    const toPhysio = s!.role === 'COACH' || s!.role === 'VIEWER'
    await notifyByRoleTeam(
      toPhysio ? ['PHYSIO', 'ADMIN'] : ['COACH'],
      playerTeamIds(abs.player),
      {
        title: '💬 Reha-Abstimmung',
        body: `${s!.name} zu ${name}: ${d.body.slice(0, 80)}`,
        url: '/dashboard',
      },
    )
    return NextResponse.json(created, { status: 201 })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
