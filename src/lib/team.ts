import type { Prisma } from '@prisma/client'
import { cookies } from 'next/headers'
import { prisma } from '@/lib/prisma'
import { teamLabel } from '@/lib/labels'
import { getSession, isAdmin } from '@/lib/session'
import { inTeams } from '@/lib/playerTeams'

export const TEAM_COOKIE = 'selectedTeamId'

type TeamWhere = { teamId?: string | { in: string[] } }

// Lesbarer Team-Label-Snapshot (für TeamMembership-Historie)
export function formatTeamLabel(t: {
  category: string
  name: string
  season: string | null
  seasonType: string | null
}): string {
  return teamLabel(t, { withName: true })
}

// Teams, die die aktuelle Session sehen darf (Admin/'*' = alle).
export async function getTeams() {
  const s = getSession()
  // Ohne Login keine Mannschaftsnamen preisgeben (z. B. auf der Login-Seite).
  if (!s) return []
  // Trainer-Scouting ist vertraulich: „alle Mannschaften“ schließt es für
  // Nicht-Admins nicht ein, dafür braucht es eine ausdrückliche Zuweisung.
  const where =
    s.teams !== '*' ? { id: { in: s.teams } } : isAdmin(s) ? {} : { kind: 'PLAYERS' as const }
  const [teams, multi] = await Promise.all([
    prisma.team.findMany({
      where,
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
      include: { _count: { select: { players: true, scoutingTargets: true } } },
    }),
    prisma.player.findMany({ where: { extraTeamIds: { isEmpty: false } }, select: { extraTeamIds: true } }),
  ])
  // Kadergröße inkl. Personen, die hier zusätzlich zur Hauptmannschaft stehen
  // (Fragebogen-Fragen weglassen: die Liste geht auf jeder Seite an den Browser)
  return teams.map(({ surveyQuestions: _q, ...t }) => ({
    ...t,
    _count: { ...t._count, players: t._count.players + multi.filter((p) => p.extraTeamIds.includes(t.id)).length },
  }))
}

// Ausgewähltes Team aus dem Cookie. null = "Alle (erlaubten) Teams".
export function getSelectedTeamId(): string | null {
  const v = cookies().get(TEAM_COOKIE)?.value
  return v && v !== 'ALL' ? v : null
}

// Gemeinsame Scope-Logik: kombiniert Team-Auswahl (Cookie) mit den
// erlaubten Teams der Session.
// Für Daten mit eigenem teamId (Einheiten, Aufstellungen); für Spielerinnen playerTeamWhere().
export function scopedTeamWhere(): TeamWhere {
  const s = getSession()
  const sel = getSelectedTeamId()
  if (!s) return { teamId: { in: [] } } // kein Zugriff
  if (s.teams === '*') return sel ? { teamId: sel } : {}
  if (sel && s.teams.includes(sel)) return { teamId: sel }
  return { teamId: { in: s.teams } }
}

function scopedTeamIds(): string[] | null {
  const { teamId } = scopedTeamWhere()
  return teamId === undefined ? null : typeof teamId === 'string' ? [teamId] : teamId.in
}

// where-Fragment für Player-Queries (Haupt- oder weitere Mannschaft).
export function playerTeamWhere(): Prisma.PlayerWhereInput {
  const ids = scopedTeamIds()
  return ids ? inTeams(ids) : {}
}

// where-Fragment für Queries über die player-Relation (Conversation, GameStat).
export function viaPlayerTeamWhere(): { player?: Prisma.PlayerWhereInput } {
  const ids = scopedTeamIds()
  return ids ? { player: inTeams(ids) } : {}
}

// where-Fragment für Scouting-Targets (Mannschaft, für die gescoutet wird).
export function scoutingTeamWhere(): Prisma.ScoutingTargetWhereInput {
  return { AND: [scopedTeamWhere(), scoutingAccessWhere()] }
}

// where-Fragment für den Trainer-Bereich (Trainerteam + Kandidaten), optional
// auf eine Trainer-Mannschaft eingeschränkt.
export function staffWhere(teamId?: string | null): Prisma.ScoutingTargetWhereInput {
  return { AND: [scoutingAccessWhere(), { team: { kind: 'STAFF' } }, teamId ? { teamId } : {}] }
}

// Alles, was die Session im Scouting sehen darf (ohne Team-Auswahl).
// Trainerkandidaten: nur Admins und Nutzer mit ausdrücklich zugewiesener Mannschaft.
export function scoutingAccessWhere(): Prisma.ScoutingTargetWhereInput {
  const s = getSession()
  if (!s) return { teamId: { in: [] } }
  if (s.teams !== '*') return { teamId: { in: s.teams } }
  return isAdmin(s) ? {} : { OR: [{ teamId: null }, { team: { kind: 'PLAYERS' } }] }
}

// where-Fragment für AthleticTest: Team-Stempel des Tests. Wer in mehreren
// Mannschaften steht, erscheint mit allen Tests in jeder davon.
export function athleticTeamWhere(): Prisma.AthleticTestWhereInput {
  const ids = scopedTeamIds()
  if (!ids) return {}
  return { OR: [{ teamId: { in: ids } }, { player: { AND: [{ extraTeamIds: { isEmpty: false } }, inTeams(ids)] } }] }
}
