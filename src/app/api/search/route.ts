import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { inTeams } from '@/lib/playerTeams'
import { getSession, canMedical } from '@/lib/session'
import { getPerms } from '@/lib/permissions'
import { scoutingAccessWhere } from '@/lib/team'
import { coachRoleLabel, positionShort, statusLabel, teamLabel } from '@/lib/labels'

// Globale Suche (⌘K): Spielerinnen + Scouting, nur in den erlaubten Mannschaften
export async function GET(req: Request) {
  const s = getSession()
  if (!s) return NextResponse.json({ error: 'Nicht angemeldet.' }, { status: 401 })
  const q = (new URL(req.url).searchParams.get('q') ?? '').trim()
  if (q.length < 2) return NextResponse.json({ players: [], scouting: [] })

  const perms = await getPerms()
  const teamScope = s.teams === '*' ? {} : inTeams(s.teams)
  // Vor- und/oder Nachname: jedes Wort muss irgendwo im Namen vorkommen
  const words = q.split(/\s+/).filter(Boolean).slice(0, 3)
  const nameWhere = {
    AND: words.map((w) => ({
      OR: [
        { firstName: { contains: w, mode: 'insensitive' as const } },
        { lastName: { contains: w, mode: 'insensitive' as const } },
      ],
    })),
  }

  const [players, scouting] = await Promise.all([
    perms.KADER.view
      ? prisma.player.findMany({
          where: { ...teamScope, ...nameWhere },
          orderBy: [{ status: 'asc' }, { lastName: 'asc' }],
          take: 8,
          include: { team: true },
        })
      : Promise.resolve([]),
    perms.SCOUTING.view
      ? prisma.scoutingTarget.findMany({
          where: { AND: [scoutingAccessWhere(), nameWhere] },
          orderBy: { lastName: 'asc' },
          include: { team: { select: { kind: true } } },
          take: 5,
        })
      : Promise.resolve([]),
  ])

  return NextResponse.json({
    medical: canMedical(s),
    canEdit: perms.KADER.edit,
    players: players.map((p) => ({
      id: p.id,
      name: `${p.firstName} ${p.lastName}`,
      sub: [teamLabel(p.team), positionShort(p.position), p.status !== 'AVAILABLE' ? statusLabel(p.status) : null]
        .filter(Boolean)
        .join(' · '),
      archived: p.status === 'INACTIVE',
    })),
    scouting: scouting.map((t) => ({
      id: t.id,
      name: `${t.firstName} ${t.lastName}`,
      sub: `${t.currentClub} · ${t.team?.kind === 'STAFF' ? coachRoleLabel(t.coachRole) : positionShort(t.position)}`,
    })),
  })
}
