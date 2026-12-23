import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import { playerTeamIds } from '@/lib/playerTeams'
import { teamLabel } from '@/lib/labels'
import { consentPoints } from '@/lib/consent'
import { addDays, berlinNow, dateToDay, dayLabel, minutesBetween, sessionOpen, WELLNESS_ITEMS, wellnessOpen } from '@/lib/survey'
import { expectedAt, findByToken, loadSessions, wellnessTeam } from '@/lib/surveyData'
import { extraValue, questionsFor, questionsToAgree, readExtra } from '@/lib/surveyQuestions'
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

// Eigene Fragen: Werte ohne vertrauliche Antworten, von denen nur bekannt ist, dass es sie gibt
const openExtra = (raw: unknown) => Object.fromEntries(readExtra(raw).filter((a) => !a.medicalOnly).map((a) => [a.id, a.value]))
const keptIds = (raw: unknown) => readExtra(raw).filter((a) => a.medicalOnly).map((a) => a.id)
const extraDetails = (raw: unknown) => readExtra(raw).map((a) => `${a.text} ${a.medicalOnly ? 'beantwortet' : extraValue(a)}`)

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
  const { access, player, teams, minor, status } = ctx
  const now = berlinNow()
  const playerId = player.id
  const main = teams.find((t) => t.id === player.teamId) ?? teams[0]
  const agree = questionsToAgree(teams)
  const base = {
    token: params.token,
    firstName: player.firstName,
    team: teams.filter((t) => !t.archived).map((t) => teamLabel(t)).join(' + '),
    status,
    minor,
    consent: consentPoints(main.name, agree),
    agree: {
      all: agree.map((q) => q.key),
      open: agree.filter((q) => !access.agreedQuestions.includes(q.key) && !access.declinedQuestions.includes(q.key)),
      declined: agree.filter((q) => access.declinedQuestions.includes(q.key)),
    },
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
        questions: questionsFor(teams.find((t) => t.id === s.teamId)?.surveyQuestions, 'session', access, minor)
          .filter((q) => q.id !== 'minutes' || minutesBetween(s.startTime, s.endTime) == null),
        answer: f
          ? {
              attended: f.attended, kept: keptIds(f.extra),
              values: { rpe: f.rpe, quality: f.quality, performance: f.performance, minutes: f.minutes, comment: f.comment, ...openExtra(f.extra) },
            }
          : null,
      }
    })
  const team = active ? wellnessTeam(player, teams, now.day) : null
  const today = entries.find((e) => dateToDay(e.date) === now.day)
  // Schmerzdetails und vertrauliche Antworten gehen bewusst nicht zurück an die Seite: den
  // Link kennt auch das Trainerteam.
  const history: HistoryRow[] = [
    ...entries.map((e) => ({
      type: 'wellness' as const, id: e.id, day: dateToDay(e.date), label: 'Befinden',
      detail: [
        ...WELLNESS_ITEMS.filter((i) => e[i.key] != null).map((i) => `${i.label} ${e[i.key]}`),
        e.sleepHours != null && `${e.sleepHours.toLocaleString('de-DE')} h Schlaf`,
        e.hasPain && 'Schmerzen angegeben',
        ...extraDetails(e.extra),
      ].filter(Boolean).join(' · '),
    })),
    ...feedbacks.map((f) => ({
      type: 'session' as const, id: f.id, day: dateToDay(f.date),
      label: f.lineupId ? `Spiel${f.lineup?.opponent ? ` gegen ${f.lineup.opponent}` : ''}` : `Training${f.unit?.focus ? ` · ${f.unit.focus}` : ''}`,
      detail: f.attended
        ? [
            f.rpe != null && `Anstrengung ${f.rpe}`,
            f.quality != null && `Qualität ${f.quality}`,
            f.performance != null && `Leistung ${f.performance}`,
            f.minutes != null && `${f.minutes} Min.`,
            f.comment && `„${f.comment}“`,
            ...extraDetails(f.extra),
          ].filter(Boolean).join(' · ')
        : 'nicht dabei',
    })),
  ].sort((a, b) => b.day.localeCompare(a.day))

  return (
    <PlayerSurvey
      {...base}
      wellness={{
        due: !!team,
        open: wellnessOpen(now.time),
        questions: team ? questionsFor(team.surveyQuestions, 'wellness', access, minor) : [],
        answer: today
          ? {
              hasPain: today.hasPain, kept: keptIds(today.extra),
              values: {
                sleep: today.sleep, fatigue: today.fatigue, soreness: today.soreness, stress: today.stress, mood: today.mood,
                sleepHours: today.sleepHours, ...openExtra(today.extra),
              },
            }
          : null,
      }}
      sessions={forms}
      history={history}
    />
  )
}
