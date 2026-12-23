import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import { playerTeamIds } from '@/lib/playerTeams'
import { teamLabel } from '@/lib/labels'
import { consentPoints } from '@/lib/consent'
import { addDays, ageOn, berlinNow, dateToDay, dayLabel, minutesBetween, sessionOpen, wellnessOpen } from '@/lib/survey'
import { expectedAt, findByToken, loadSessions, wellnessDue } from '@/lib/surveyData'
import { PlayerSurvey, type HistoryRow, type SessionForm } from '@/components/PlayerSurvey'

export const dynamic = 'force-dynamic'

export function generateMetadata({ params }: { params: { token: string } }): Metadata {
  return {
    title: 'Mein Fragebogen',
    description: 'Persönlicher Fragebogen',
    manifest: `/f/${encodeURIComponent(params.token)}/manifest`,
    appleWebApp: { capable: true, statusBarStyle: 'default', title: 'Fragebogen' },
  }
}

export default async function PlayerSurveyPage({ params }: { params: { token: string } }) {
  const ctx = await findByToken(params.token)
  if (!ctx) {
    return (
      <div className="card max-w-md mx-auto text-center">
        <h1 className="page-title mb-1">Dieser Link gilt nicht mehr</h1>
        <p className="text-sm text-ink-secondary">Bitte frag dein Trainerteam nach einem neuen Link.</p>
      </div>
    )
  }
  const { player, teams, status } = ctx
  const now = berlinNow()
  const playerId = player.id
  const main = teams.find((t) => t.id === player.teamId) ?? teams[0]
  const base = {
    token: params.token,
    firstName: player.firstName,
    team: teams.filter((t) => !t.archived).map((t) => teamLabel(t)).join(' + '),
    status,
    minor: ageOn(player.birthDate, now.day) < 18,
    consent: consentPoints(main.name),
  }
  const [entries, feedbacks] = await Promise.all([
    prisma.wellnessEntry.findMany({ where: { playerId }, orderBy: { date: 'desc' } }),
    prisma.sessionFeedback.findMany({
      where: { playerId }, orderBy: { date: 'desc' },
      include: { unit: { select: { focus: true } }, lineup: { select: { opponent: true } } },
    }),
  ])

  const active = status === 'ACTIVE'
  const sessions = active
    ? (await loadSessions(teams, addDays(now.day, -1), now.day)).filter((s) => s.active && expectedAt(player, s))
    : []
  const forms: SessionForm[] = sessions
    .filter((s) => s.day === now.day || sessionOpen(s, now))
    .map((s) => {
      const f = feedbacks.find((x) => (s.kind === 'unit' ? x.unitId : x.lineupId) === s.id)
      return {
        kind: s.kind, id: s.id, title: s.title, when: s.day === now.day ? 'heute' : `gestern, ${dayLabel(s.day)}`,
        open: sessionOpen(s, now), opensAt: s.endTime,
        askMinutes: minutesBetween(s.startTime, s.endTime) == null,
        answer: f
          ? { attended: f.attended, rpe: f.rpe, quality: f.quality, performance: f.performance, minutes: f.minutes, comment: f.comment }
          : null,
      }
    })
  const today = entries.find((e) => dateToDay(e.date) === now.day)
  // Schmerzdetails gehen bewusst nicht zurück an die Seite: den Link kennt auch das Trainerteam.
  const history: HistoryRow[] = [
    ...entries.map((e) => ({
      type: 'wellness' as const, id: e.id, day: dateToDay(e.date), label: 'Befinden',
      detail: `Schlaf ${e.sleep} · Frische ${e.fatigue} · Muskeln ${e.soreness} · Stress ${e.stress} · Stimmung ${e.mood}${
        e.sleepHours != null ? ` · ${e.sleepHours.toLocaleString('de-DE')} h Schlaf` : ''}${e.hasPain ? ' · Schmerzen angegeben' : ''}`,
    })),
    ...feedbacks.map((f) => ({
      type: 'session' as const, id: f.id, day: dateToDay(f.date),
      label: f.lineupId ? `Spiel${f.lineup?.opponent ? ` gegen ${f.lineup.opponent}` : ''}` : `Training${f.unit?.focus ? ` · ${f.unit.focus}` : ''}`,
      detail: f.attended
        ? `Anstrengung ${f.rpe} · Qualität ${f.quality} · Leistung ${f.performance}${f.minutes != null ? ` · ${f.minutes} Min.` : ''}${f.comment ? ` · „${f.comment}“` : ''}`
        : 'nicht dabei',
    })),
  ].sort((a, b) => b.day.localeCompare(a.day))

  return (
    <PlayerSurvey
      {...base}
      wellness={{
        due: active && wellnessDue(teams, now.day),
        open: wellnessOpen(now.time),
        answer: today
          ? { sleep: today.sleep, fatigue: today.fatigue, soreness: today.soreness, stress: today.stress, mood: today.mood, sleepHours: today.sleepHours, hasPain: today.hasPain }
          : null,
      }}
      sessions={forms}
      history={history}
    />
  )
}
