import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { apiErrorMessage } from '@/lib/apiError'
import { POSITION_VALUES } from '@/lib/labels'
import { formatTeamLabel } from '@/lib/team'
import { denyTeam, allowedPlayerWhere } from '@/lib/access'
import { checkExtraTeams } from '@/lib/extraTeams'
import { membershipOps } from '@/lib/playerTeams'

const PlayerSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  birthDate: z.string(),
  position: z.enum(POSITION_VALUES),
  altPosition: z.enum(POSITION_VALUES).optional().nullable(),
  jerseyNumber: z.number().int().optional().nullable(),
  subTeam: z.string().optional().nullable(),
  trainingGroup: z.string().optional().nullable(),
  dominantHand: z.enum(['LEFT', 'RIGHT']).default('RIGHT'),
  stickLength: z.number().optional().nullable(),
  phone: z.string().optional().nullable(),
  cornerOffense: z.array(z.string()).default([]),
  cornerDefense: z.array(z.string()).default([]),
  isCaptain: z.boolean().default(false),
  status: z.enum(['AVAILABLE', 'INJURED', 'ILL', 'RETURNING', 'SUSPENDED', 'INACTIVE']).default('AVAILABLE'),
  statusUntil: z.string().optional().nullable(),
  statusNote: z.string().optional().nullable(),
  teamId: z.string().min(1),
  extraTeamIds: z.array(z.string()).default([]), // weitere Mannschaften (Erwachsene)
})

export async function GET() {
  const players = await prisma.player.findMany({
    where: allowedPlayerWhere(),
    orderBy: [{ position: 'asc' }, { lastName: 'asc' }],
    include: {
      _count: { select: { gameStats: true, conversations: true } },
    },
  })
  return NextResponse.json(players)
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const data = PlayerSchema.parse(body)
    const denied = denyTeam(data.teamId)
    if (denied) return denied
    data.extraTeamIds = Array.from(new Set(data.extraTeamIds)).filter((id) => id !== data.teamId)
    const extra = await checkExtraTeams(data.extraTeamIds)
    if (extra.error) return extra.error
    const created = await prisma.player.create({
      data: {
        ...data,
        birthDate: new Date(data.birthDate),
        statusUntil: data.statusUntil ? new Date(data.statusUntil) : null,
      },
      include: { team: true },
    })
    await prisma.teamMembership.create({
      data: {
        playerId: created.id,
        teamId: created.teamId,
        teamLabel: formatTeamLabel(created.team),
        fromDate: created.joinedAt,
      },
    })
    if (extra.teams.length) {
      await prisma.$transaction(membershipOps(prisma, created.id, [created.teamId, ...created.extraTeamIds], extra.teams))
    }
    return NextResponse.json(created, { status: 201 })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
