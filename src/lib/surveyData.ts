import { randomBytes } from 'crypto'
import { NextResponse } from 'next/server'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { getPerms } from '@/lib/permissions'
import { denyPlayer, denyTeam } from '@/lib/access'
import { inTeams, playerTeamIds } from '@/lib/playerTeams'
import {
  addDays, ageOn, berlinNow, dateToDay, dayToDate, isoWeekday, participation, wellnessAlerts, wellnessScore, type Participation,
} from '@/lib/survey'

export const newToken = () => randomBytes(24).toString('base64url')

// ---------- Rechte (Trainerstab) ----------
const noEdit = () => NextResponse.json({ error: 'Keine Berechtigung zum Bearbeiten.' }, { status: 403 })

export async function denySurveyTeam(teamId: string | null): Promise<NextResponse | null> {
  return denyTeam(teamId) ?? ((await getPerms()).FRAGEBOGEN.edit ? null : noEdit())
}
export async function denySurveyPlayer(playerId: string): Promise<NextResponse | null> {
  return (await denyPlayer(playerId)) ?? ((await getPerms()).FRAGEBOGEN.edit ? null : noEdit())
}

// ---------- Termine (Training + Spiel) ----------
export type SurveySession = {
  kind: 'unit' | 'game'
  id: string
  teamId: string
  day: string
  startTime: string | null
  endTime: string | null
  title: string
  override: boolean | null // null = wie Mannschaft
  active: boolean // Fragebogen ist für diesen Termin an
  cancelled: boolean
  auto: boolean // aus festen Trainingszeiten
  subTeam: string | null
  trainingGroup: string | null
  lineup: string[] | null // Spiel: Aufgestellte + Bank (null = keine Aufstellung → ganze Mannschaft)
}

export async function loadSessions(
  teams: { id: string; sessionFeedbackEnabled: boolean; archived: boolean }[],
  fromDay: string,
  toDay: string,
): Promise<SurveySession[]> {
  if (teams.length === 0) return []
  const on = new Map(teams.map((t) => [t.id, t.sessionFeedbackEnabled && !t.archived]))
  const where = { teamId: { in: teams.map((t) => t.id) }, date: { gte: dayToDate(fromDay), lt: dayToDate(addDays(toDay, 1)) } }
  const [units, games] = await Promise.all([
    prisma.trainingUnit.findMany({ where }),
    prisma.lineup.findMany({ where: { ...where, deletedAt: null } }),
  ])
  const out: SurveySession[] = [
    ...units.map((u) => ({
      kind: 'unit' as const, id: u.id, teamId: u.teamId!, day: dateToDay(u.date), startTime: u.startTime, endTime: u.endTime,
      title: u.focus ? `Training · ${u.focus}` : 'Training', override: u.feedback, cancelled: u.cancelled, auto: !!u.autoKey,
      active: !u.cancelled && (u.feedback ?? on.get(u.teamId!) ?? false),
      subTeam: u.subTeam, trainingGroup: u.trainingGroup, lineup: null,
    })),
    ...games.map((g) => {
      const ids = [...((g.slots as (string | null)[]) ?? []), ...((g.bench as string[]) ?? [])].filter((x): x is string => !!x)
      return {
        kind: 'game' as const, id: g.id, teamId: g.teamId!, day: dateToDay(g.date), startTime: null, endTime: null,
        title: g.opponent ? `Spiel gegen ${g.opponent}` : 'Spiel', override: g.feedback, cancelled: false, auto: false,
        active: g.feedback ?? on.get(g.teamId!) ?? false, subTeam: g.subTeam, trainingGroup: null, lineup: ids.length ? ids : null,
      }
    }),
  ]
  return out.sort((a, b) => a.day.localeCompare(b.day) || (a.startTime ?? '').localeCompare(b.startTime ?? ''))
}

// Alles, was nötig ist, um zu entscheiden, wer einen Fragebogen bekommt
export const surveyPlayerSelect = {
  id: true, firstName: true, lastName: true, birthDate: true, status: true, teamId: true, extraTeamIds: true,
  subTeam: true, trainingGroup: true, surveyAccess: true,
  absences: { select: { startDate: true, actualReturn: true, trainingCleared: true } },
  availabilities: { select: { startDate: true, endDate: true } },
} satisfies Prisma.PlayerSelect
export type SurveyPlayer = Prisma.PlayerGetPayload<{ select: typeof surveyPlayerSelect }>

export const partOf = (p: SurveyPlayer, today = berlinNow().day): Participation => participation(p, p.surveyAccess, today)

// Gehört der Spieler zu diesem Termin? Verletzte (ohne Freigabe) und Abwesende werden nicht gefragt.
export function expectedAt(p: SurveyPlayer, s: SurveySession): boolean {
  if (p.status === 'INACTIVE' || !playerTeamIds(p).includes(s.teamId)) return false
  if (s.lineup) return s.lineup.includes(p.id)
  if (s.subTeam && s.subTeam !== p.subTeam) return false
  if (s.trainingGroup && s.trainingGroup !== p.trainingGroup) return false
  const covers = (from: Date, to: string | null) => dateToDay(from) <= s.day && (to === null || to >= s.day)
  if (p.absences.some((a) => !a.trainingCleared && covers(a.startDate, a.actualReturn && addDays(dateToDay(a.actualReturn), -1)))) return false
  return !p.availabilities.some((a) => covers(a.startDate, dateToDay(a.endDate ?? a.startDate)))
}

export const surveyTeamSelect = {
  id: true, name: true, category: true, season: true, seasonType: true, archived: true, kind: true,
  wellnessEnabled: true, wellnessDays: true, sessionFeedbackEnabled: true, trainingTimes: true, surveyQuestions: true,
} satisfies Prisma.TeamSelect
export type SurveyTeam = Prisma.TeamGetPayload<{ select: typeof surveyTeamSelect }>

export const wellnessDue = (teams: SurveyTeam[], day: string): boolean =>
  teams.some((t) => t.wellnessEnabled && !t.archived && t.wellnessDays.includes(isoWeekday(day)))

// Wer in zwei Mannschaften spielt, füllt das Befinden einmal aus: mit den Fragen der
// Hauptmannschaft, wenn sie heute fragt, sonst mit denen der anderen.
export const wellnessTeam = (p: { teamId: string }, teams: SurveyTeam[], day: string): SurveyTeam | null => {
  const due = teams.filter((t) => wellnessDue([t], day))
  return due.find((t) => t.id === p.teamId) ?? due[0] ?? null
}

// ---------- Persönlicher Bereich ----------
export async function findByToken(token: string) {
  if (!/^[A-Za-z0-9_-]{32}$/.test(token)) return null
  const access = await prisma.surveyAccess.findUnique({ where: { token }, include: { player: { select: surveyPlayerSelect } } })
  if (!access || access.locked || access.player.status === 'INACTIVE') return null
  const teams = await prisma.team.findMany({ where: { id: { in: playerTeamIds(access.player) } }, select: surveyTeamSelect })
  const minor = ageOn(access.player.birthDate, berlinNow().day) < 18
  return { access, player: access.player, teams, minor, status: partOf(access.player) }
}

// Einwilligung zurückziehen: Antworten und Geräte sofort löschen
export function withdrawOps(playerId: string) {
  return [
    ...deleteAnswerOps(playerId),
    prisma.pushSubscription.deleteMany({ where: { playerId, userId: null } }),
    prisma.pushSubscription.updateMany({ where: { playerId }, data: { playerId: null } }),
    prisma.surveyAccess.updateMany({
      where: { playerId },
      data: { consentAt: null, consentVersion: null, guardianConsentAt: null, guardianConsentBy: null, declinedAt: new Date(), agreedQuestions: [], declinedQuestions: [], guardianQuestions: [] },
    }),
  ]
}
export function deleteAnswerOps(playerId: string) {
  return [
    prisma.wellnessEntry.deleteMany({ where: { playerId } }),
    prisma.sessionFeedback.deleteMany({ where: { playerId } }),
  ]
}

// ---------- Automatisches Löschen (täglicher Cron) ----------
export const KEEP_MONTHS = 12
export const KEEP_DAYS_AFTER_LEAVING = 30

export async function pruneSurveyData(): Promise<Record<string, number>> {
  try {
    const cutoff = new Date()
    cutoff.setUTCMonth(cutoff.getUTCMonth() - KEEP_MONTHS)
    const left = {
      status: 'INACTIVE' as const,
      leftAt: { lt: new Date(Date.now() - KEEP_DAYS_AFTER_LEAVING * 86_400_000) },
    }
    const gone = { OR: [{ date: { lt: cutoff } }, { player: left }] }
    const goneIds = (await prisma.surveyAccess.findMany({ where: { player: left }, select: { playerId: true } })).map((a) => a.playerId)
    const [w, f] = await prisma.$transaction([
      prisma.wellnessEntry.deleteMany({ where: gone }),
      prisma.sessionFeedback.deleteMany({ where: gone }),
      prisma.pushSubscription.deleteMany({ where: { playerId: { in: goneIds }, userId: null } }),
      prisma.surveyAccess.deleteMany({ where: { playerId: { in: goneIds } } }),
    ])
    return { surveyPrunedWellness: w.count, surveyPrunedSessions: f.count }
  } catch {
    return { surveyPrunedWellness: -1, surveyPrunedSessions: -1 }
  }
}

export const teamPlayers = (teamId: string) =>
  prisma.player.findMany({
    where: { ...inTeams(teamId), status: { not: 'INACTIVE' } },
    select: surveyPlayerSelect,
    orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
  })

// ---------- Auswertung ----------
const HISTORY_DAYS = 60

// Einträge eines Tages mit Hinweisen (Einzelwert 1, deutlich unter dem eigenen Schnitt)
export async function wellnessOfDay(playerIds: string[], day: string) {
  if (playerIds.length === 0) return []
  const rows = await prisma.wellnessEntry.findMany({
    where: { playerId: { in: playerIds }, date: { gte: dayToDate(addDays(day, -HISTORY_DAYS)), lte: dayToDate(day) } },
    orderBy: { date: 'asc' },
  })
  const earlier = new Map<string, typeof rows>()
  for (const r of rows) if (dateToDay(r.date) !== day) earlier.set(r.playerId, [...(earlier.get(r.playerId) ?? []), r])
  return rows
    .filter((r) => dateToDay(r.date) === day)
    .map((r) => ({ ...r, score: wellnessScore(r), alerts: wellnessAlerts(r, earlier.get(r.playerId) ?? []) }))
}

// Alles für den Baustein „Befinden & Belastung“ auf „Heute“
export async function todayOverview(playerWhere: Prisma.PlayerWhereInput) {
  const day = berlinNow().day
  const teams = await prisma.team.findMany({
    where: { archived: false, kind: 'PLAYERS', OR: [{ wellnessEnabled: true }, { sessionFeedbackEnabled: true }] },
    select: surveyTeamSelect,
  })
  const players = await prisma.player.findMany({
    where: { AND: [playerWhere, inTeams(teams.map((t) => t.id))], status: { not: 'INACTIVE' } },
    select: surveyPlayerSelect,
  })
  if (players.length === 0) return null
  const active = players.filter((p) => partOf(p, day) === 'ACTIVE')
  const due = active.filter((p) => wellnessDue(teams.filter((t) => playerTeamIds(p).includes(t.id)), day))
  const entries = await wellnessOfDay(active.map((p) => p.id), day)
  return {
    due: due.length,
    answered: entries.length,
    flagged: entries
      .filter((e) => e.alerts.length || e.hasPain)
      .map((e) => ({ ...e, player: active.find((p) => p.id === e.playerId)! })),
  }
}
