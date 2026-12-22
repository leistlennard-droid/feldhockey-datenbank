import type { Prisma } from '@prisma/client'
import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { canAccessTeam, getSession, isAdmin } from '@/lib/session'
import { scoutingAccessWhere } from '@/lib/team'
import { getPerms } from '@/lib/permissions'
import { inTeams, playerTeamIds } from '@/lib/playerTeams'

// Zugriffsprüfungen für API-Routen: Nutzer mit eingeschränkten Mannschaften
// dürfen nur Daten ihrer Mannschaften lesen/ändern. Rückgabe: null = erlaubt,
// sonst eine fertige Fehler-Response (404, damit fremde IDs nicht auffallen).

const notFound = () => NextResponse.json({ error: 'Eintrag nicht gefunden.' }, { status: 404 })
const forbidden = () =>
  NextResponse.json({ error: 'Kein Zugriff auf diese Mannschaft.' }, { status: 403 })

// Mannschaft direkt (z.B. beim Anlegen mit teamId). null/undefined = kein Team → nur Vollzugriff.
export function denyTeam(teamId: string | null | undefined): NextResponse | null {
  const s = getSession()
  if (s?.teams === '*') return null
  return canAccessTeam(s, teamId) ? null : forbidden()
}

// Wie denyTeam, aber Trainer-Mannschaften (kind = STAFF) nur für Admins und
// ausdrücklich zugewiesene Nutzer. Für alles, was Trainerkandidaten berührt.
export async function denyStaffAwareTeam(teamId: string): Promise<NextResponse | null> {
  const denied = denyTeam(teamId)
  if (denied) return denied
  const s = getSession()
  if (isAdmin(s) || s?.teams !== '*') return null
  const team = await prisma.team.findUnique({ where: { id: teamId }, select: { kind: true } })
  return team?.kind === 'STAFF' ? forbidden() : null
}

// Darf die Session diesen Scouting-Eintrag sehen? (Alt-Einträge ohne Mannschaft:
// nur Vollzugriff)
export async function canAccessScoutingTarget(id: string): Promise<boolean> {
  const n = await prisma.scoutingTarget.count({ where: { AND: [{ id }, scoutingAccessWhere()] } })
  return n > 0
}

// Schreibzugriff auf Gespräche/Vereinbarungen im Trainer-Bereich: Eintrag muss
// sichtbar sein, zu einer Trainer-Mannschaft gehören und das Bearbeiten-Recht haben.
export async function denyCoachEdit(targetId: string): Promise<NextResponse | null> {
  const n = await prisma.scoutingTarget.count({
    where: { AND: [{ id: targetId, team: { kind: 'STAFF' } }, scoutingAccessWhere()] },
  })
  if (n === 0) return notFound()
  return (await getPerms()).SCOUTING.edit
    ? null
    : NextResponse.json({ error: 'Keine Berechtigung zum Bearbeiten.' }, { status: 403 })
}

// Zugriff über irgendeine Mannschaft der Person (z.B. 1. oder 2. Damen).
const canAccessPlayer = (s: ReturnType<typeof getSession>, p: { teamId: string; extraTeamIds: string[] }) =>
  playerTeamIds(p).some((id) => canAccessTeam(s, id))

export async function denyPlayer(playerId: string): Promise<NextResponse | null> {
  return denyPlayers([playerId])
}

export async function denyPlayers(ids: string[]): Promise<NextResponse | null> {
  const s = getSession()
  if (s?.teams === '*') return null
  const players = await prisma.player.findMany({
    where: { id: { in: ids } },
    select: { teamId: true, extraTeamIds: true },
  })
  if (players.length !== new Set(ids).size) return notFound()
  return players.every((p) => canAccessPlayer(s, p)) ? null : notFound()
}

// Einträge, die an einer Spielerin hängen (über die Relation `player`).
type PlayerOwned =
  | 'conversation'
  | 'characterRating'
  | 'skillAssessment'
  | 'gameStat'
  | 'availability'

export async function denyPlayerRecord(model: PlayerOwned, id: string): Promise<NextResponse | null> {
  const s = getSession()
  if (s?.teams === '*') return null
  const rec = await (prisma[model] as any).findUnique({
    where: { id },
    select: { player: { select: { teamId: true, extraTeamIds: true } } },
  })
  if (!rec) return notFound()
  return canAccessPlayer(s, rec.player) ? null : notFound()
}

// Einträge mit optionaler Mannschaft (teamId null = teamübergreifend).
type TeamOwned = 'lineup' | 'trainingUnit' | 'seasonPlan'

export async function denyTeamRecord(model: TeamOwned, id: string): Promise<NextResponse | null> {
  const s = getSession()
  if (s?.teams === '*') return null
  const rec = await (prisma[model] as any).findUnique({ where: { id }, select: { teamId: true } })
  if (!rec) return notFound()
  if (rec.teamId == null) return null
  return canAccessTeam(s, rec.teamId) ? null : notFound()
}

// where-Fragmente für Listen: nur Spielerinnen, die die Session sehen darf.
export function allowedPlayerWhere(): Prisma.PlayerWhereInput {
  const s = getSession()
  if (s?.teams === '*') return {}
  return inTeams(s ? s.teams : [])
}

export function allowedViaPlayerWhere(): { player?: Prisma.PlayerWhereInput } {
  return getSession()?.teams === '*' ? {} : { player: allowedPlayerWhere() }
}
