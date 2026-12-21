import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { canAccessTeam, getSession } from '@/lib/session'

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

export async function denyPlayer(playerId: string): Promise<NextResponse | null> {
  return denyPlayers([playerId])
}

export async function denyPlayers(ids: string[]): Promise<NextResponse | null> {
  const s = getSession()
  if (s?.teams === '*') return null
  const players = await prisma.player.findMany({
    where: { id: { in: ids } },
    select: { teamId: true },
  })
  if (players.length !== new Set(ids).size) return notFound()
  return players.every((p) => canAccessTeam(s, p.teamId)) ? null : notFound()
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
    select: { player: { select: { teamId: true } } },
  })
  if (!rec) return notFound()
  return canAccessTeam(s, rec.player.teamId) ? null : notFound()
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

// where-Fragmente für Listen: nur Mannschaften, die die Session sehen darf.
export function allowedTeamWhere(): { teamId?: { in: string[] } } {
  const s = getSession()
  if (!s) return { teamId: { in: [] } }
  return s.teams === '*' ? {} : { teamId: { in: s.teams } }
}

export function allowedViaPlayerWhere(): { player?: { teamId: { in: string[] } } } {
  const w = allowedTeamWhere()
  return w.teamId ? { player: { teamId: w.teamId } } : {}
}
