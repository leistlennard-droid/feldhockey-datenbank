import Link from 'next/link'
import { headers } from 'next/headers'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { getSelectedTeamId, getTeams } from '@/lib/team'
import { teamLabel } from '@/lib/labels'
import { playerTeamIds } from '@/lib/playerTeams'
import { getPerms } from '@/lib/permissions'
import { NoAccess } from '@/components/NoAccess'
import { EmptyState } from '@/components/EmptyState'
import {
  addDays, ageOn, berlinNow, dateToDay, dayLabel, dayToDate, fmt1, isoWeekday, loadOf, PARTICIPATION_LABEL,
  WEEKDAY_SHORT, WELLNESS_ITEMS,
} from '@/lib/survey'
import { expectedAt, loadSessions, partOf, surveyTeamSelect, teamPlayers, wellnessDue, wellnessOfDay, type SurveyPlayer, type SurveyTeam } from '@/lib/surveyData'
import { HORIZON_DAYS, readTimes } from '@/lib/trainingTimes'
import { SurveySettings } from '@/components/SurveySettings'
import { SurveyPlayers } from '@/components/SurveyPlayers'
import { SurveySessions } from '@/components/SurveySessions'
import { SurveyQuestionsEditor } from '@/components/SurveyQuestionsEditor'
import { extraValue, questionsToAgree, readExtra, readQuestions } from '@/lib/surveyQuestions'

export const dynamic = 'force-dynamic'

const TABS = [
  { key: 'uebersicht', label: 'Übersicht', edit: false },
  { key: 'termine', label: 'Termine', edit: true },
  { key: 'spieler', label: 'Spieler & Links', edit: true },
  { key: 'fragen', label: 'Fragen', edit: true },
  { key: 'einstellungen', label: 'Einstellungen', edit: true },
] as const

const nameOf = (p: SurveyPlayer) => `${p.firstName} ${p.lastName}`

export default async function WellnessPage({ searchParams }: { searchParams: { team?: string; tab?: string; tag?: string } }) {
  const perms = await getPerms()
  if (!perms.FRAGEBOGEN.view) return <NoAccess area="Befinden & Belastung" />
  const canEdit = perms.FRAGEBOGEN.edit
  const allTeams = (await getTeams()).filter((t) => t.kind === 'PLAYERS')
  const teams = allTeams.filter((t) => !t.archived)
  const wanted = searchParams.team ?? getSelectedTeamId()
  const picked = teams.find((t) => t.id === wanted) ?? (teams.length === 1 ? teams[0] : null)

  if (!picked) return <TeamPicker teams={teams} />
  const team = await prisma.team.findUniqueOrThrow({ where: { id: picked.id }, select: surveyTeamSelect })
  const tabs = TABS.filter((t) => canEdit || !t.edit)
  const tab = tabs.find((t) => t.key === searchParams.tab)?.key ?? 'uebersicht'
  const href = (q: Record<string, string>) => `/befinden?${new URLSearchParams({ team: team.id, ...q })}`
  const off = !team.wellnessEnabled && !team.sessionFeedbackEnabled

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-2 mb-4">
        <div>
          <h1 className="page-title">Befinden &amp; Belastung</h1>
          <p className="page-subtitle">{teamLabel(team)}</p>
        </div>
        {teams.length > 1 && <Link href="/befinden?team=alle" className="btn text-xs">Andere Mannschaft</Link>}
      </div>
      {tabs.length > 1 && (
        <nav className="profile-tabs mb-4" aria-label="Bereiche">
          {tabs.map((t) => (
            <Link key={t.key} href={href({ tab: t.key })} scroll={false} aria-current={tab === t.key ? 'page' : undefined}
              className={`profile-tab ${tab === t.key ? 'profile-tab-active' : ''}`}>
              {t.label}
            </Link>
          ))}
        </nav>
      )}

      {tab === 'uebersicht' && <Overview team={team} tag={searchParams.tag} href={href} off={off} canEdit={canEdit} medical={perms.MEDICAL.view} />}
      {tab === 'einstellungen' && (
        <SurveySettings
          key={team.id}
          teamId={team.id}
          initial={{
            wellnessEnabled: team.wellnessEnabled, wellnessDays: team.wellnessDays,
            sessionFeedbackEnabled: team.sessionFeedbackEnabled, trainingTimes: readTimes(team.trainingTimes),
          }}
        />
      )}
      {tab === 'fragen' && <Questions team={team} teamIds={allTeams.map((t) => t.id)} />}
      {tab === 'termine' && <Sessions team={team} />}
      {tab === 'spieler' && <Players team={team} />}
    </div>
  )
}

async function TeamPicker({ teams }: { teams: { id: string }[] }) {
  const list = await prisma.team.findMany({ where: { id: { in: teams.map((t) => t.id) } }, select: surveyTeamSelect, orderBy: { category: 'asc' } })
  return (
    <div>
      <h1 className="page-title">Befinden &amp; Belastung</h1>
      <p className="page-subtitle mb-4">Wähle eine Mannschaft.</p>
      {list.length === 0 && <EmptyState title="Noch keine Mannschaft" text="Lege zuerst eine Mannschaft an." action={{ label: 'Zu den Mannschaften', href: '/teams' }} />}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {list.map((t) => (
          <Link key={t.id} href={`/befinden?team=${t.id}`} className="card hover:border-border-strong transition">
            <div className="font-medium">{teamLabel(t)}</div>
            <div className="flex flex-wrap gap-1.5 mt-2">
              <span className={`pill ${t.wellnessEnabled ? 'pill-success' : ''}`}>Befinden {t.wellnessEnabled ? 'an' : 'aus'}</span>
              <span className={`pill ${t.sessionFeedbackEnabled ? 'pill-success' : ''}`}>Nach dem Training {t.sessionFeedbackEnabled ? 'an' : 'aus'}</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}

const cellClass = (v: number) => (v === 1 ? 'bg-danger-bg text-danger-text' : v === 2 ? 'bg-warn-bg text-warn-text' : v >= 4 ? 'bg-success-bg text-success-text' : 'bg-bg-secondary text-ink-secondary')

async function Overview({ team, tag, href, off, canEdit, medical }: {
  team: SurveyTeam; tag?: string; href: (q: Record<string, string>) => string; off: boolean; canEdit: boolean; medical: boolean
}) {
  const now = berlinNow()
  const today = now.day
  const day = tag && /^\d{4}-\d{2}-\d{2}$/.test(tag) && !isNaN(dayToDate(tag).getTime()) && tag <= today ? tag : today
  const players = await teamPlayers(team.id)
  const ids = players.map((p) => p.id)
  const from = addDays(day, -27)
  const [entries, feedbacks, allSessions] = await Promise.all([
    wellnessOfDay(ids, day),
    prisma.sessionFeedback.findMany({ where: { playerId: { in: ids }, date: { gte: dayToDate(from), lte: dayToDate(day) } } }),
    loadSessions([team], addDays(day, -13), day),
  ])
  const byPlayer = new Map(players.map((p) => [p.id, p]))
  const active = players.filter((p) => partOf(p, today) === 'ACTIVE')
  const due = wellnessDue([team], day)
  const open = active.filter((p) => !entries.some((e) => e.playerId === p.id))
  const load = (id: string, since: string) =>
    feedbacks.filter((f) => f.playerId === id && dateToDay(f.date) >= since).reduce((s, f) => s + (loadOf(f) ?? 0), 0)
  const rows = [...entries].sort((a, b) => Number(b.hasPain) - Number(a.hasPain) || b.alerts.length - a.alerts.length || (a.score ?? 9) - (b.score ?? 9))
  // Spalten nur für Fragen, die heute gestellt werden oder an dem Tag beantwortet sind
  const asked = readQuestions(team.surveyQuestions).wellness.filter((q) => q.on).map((q) => q.id)
  const items = WELLNESS_ITEMS.filter((i) => asked.includes(i.key) || rows.some((e) => e[i.key] != null))
  const sessions = allSessions
    .map((s) => ({ s, answers: feedbacks.filter((f) => (s.kind === 'unit' ? f.unitId : f.lineupId) === s.id) }))
    .filter(({ s, answers }) => answers.length > 0 || (s.active && (s.day < today || !s.endTime || s.endTime <= now.time)))
    .reverse()

  if (off && entries.length === 0 && sessions.length === 0) {
    return (
      <EmptyState
        title="Fragebögen sind für diese Mannschaft aus"
        text="Spieler geben morgens an, wie es ihnen geht, und nach dem Training, wie anstrengend es war. Du siehst früh, wer überlastet ist."
        action={canEdit ? { label: 'Einschalten', href: href({ tab: 'einstellungen' }) } : undefined}
      />
    )
  }

  return (
    <div className="space-y-4">
      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="section-title mb-0">Befinden {day === today ? 'heute' : `am ${dayLabel(day)}`}</h2>
          <div className="flex items-center gap-1">
            <Link href={href({ tag: addDays(day, -1) })} className="btn text-xs" aria-label="Tag davor">‹ {dayLabel(addDays(day, -1))}</Link>
            {day < today && <Link href={href({ tag: addDays(day, 1) })} className="btn text-xs" aria-label="Tag danach">{dayLabel(addDays(day, 1))} ›</Link>}
          </div>
        </div>
        {rows.length === 0 ? (
          <p className="text-sm text-ink-secondary">
            {due ? 'Noch keine Antworten.' : `Kein Fragebogen an diesem Tag${team.wellnessEnabled ? ` (eingestellt: ${team.wellnessDays.map((d) => WEEKDAY_SHORT[d - 1]).join(', ')})` : ''}.`}
          </p>
        ) : (
          <div className="overflow-x-auto -mx-4 px-4">
            <table className="table-list table-compact min-w-[720px]">
              <thead>
                <tr>
                  <th>Spieler</th>
                  {items.map((i) => <th key={i.key} className="text-center">{i.label}</th>)}
                  <th className="text-right">Gesamt</th>
                  <th className="text-right">Stunden</th>
                  <th className="text-right" title="Anstrengung × Minuten, letzte 7 Tage. In Klammern der Wochenschnitt der letzten 4 Wochen.">Last 7 Tage</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((e) => {
                  const p = byPlayer.get(e.playerId)!
                  const pain = medical ? [e.painRegion, e.painNote].filter(Boolean).join(': ') : ''
                  return (
                    <tr key={e.id}>
                      <td>
                        <Link href={`/players/${p.id}?tab=gesundheit`} className="font-medium hover:text-accent-light">{nameOf(p)}</Link>
                        {e.hasPain && <span className="pill pill-danger ml-2">Schmerzen</span>}
                        {(e.alerts.length > 0 || pain) && (
                          <div className="text-xs text-danger-text">{[...e.alerts, pain].filter(Boolean).join(' · ')}</div>
                        )}
                        <ExtraAnswers raw={e.extra} medical={medical} />
                      </td>
                      {items.map((i) => (
                        <td key={i.key} className="text-center">
                          <span className={`inline-flex w-7 h-7 items-center justify-center rounded-md text-xs font-medium ${e[i.key] == null ? 'text-ink-tertiary' : cellClass(e[i.key]!)}`}>{e[i.key] ?? '—'}</span>
                        </td>
                      ))}
                      <td className="text-right font-medium">{e.score != null ? fmt1(e.score) : '—'}</td>
                      <td className="text-right text-ink-secondary">{e.sleepHours != null ? `${e.sleepHours.toLocaleString('de-DE')} h` : '—'}</td>
                      <td className="text-right">
                        {load(p.id, addDays(day, -6))} <span className="text-ink-tertiary">({Math.round(load(p.id, from) / 4)})</span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        {due && open.length > 0 && (
          <p className="text-xs text-ink-secondary mt-3"><span className="font-medium text-ink-primary">Nicht ausgefüllt:</span> {open.map(nameOf).join(', ')}</p>
        )}
        {players.length > active.length && (
          <p className="text-xs text-ink-tertiary mt-1">{players.length - active.length} von {players.length} Spielern nehmen (noch) nicht teil.</p>
        )}
      </div>

      <div className="card">
        <h2 className="section-title">Letzte Trainings und Spiele</h2>
        {sessions.length === 0 ? (
          <p className="text-sm text-ink-secondary">In den letzten zwei Wochen gab es keinen Termin mit Fragebogen.</p>
        ) : (
          <div className="divide-y divide-border-tertiary">
            {sessions.map(({ s, answers }) => {
              const here = answers.filter((a) => a.attended)
              const avg = (k: 'rpe' | 'quality' | 'performance') => {
                const v = here.map((a) => a[k]).filter((x): x is number => x != null)
                return v.length ? fmt1(v.reduce((a, b) => a + b, 0) / v.length) : '—'
              }
              const expected = active.filter((p) => expectedAt(p, s))
              const missing = expected.filter((p) => !answers.some((a) => a.playerId === p.id))
              return (
                <details key={s.id} className="py-2.5 group">
                  <summary className="cursor-pointer list-none flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                    <span className="w-20 shrink-0 text-xs text-ink-tertiary tabular-nums">{dayLabel(s.day)}</span>
                    <span className="font-medium flex-1 min-w-[10rem]">{s.title}</span>
                    <span className="text-xs text-ink-secondary">Anstrengung <b className="text-ink-primary">{avg('rpe')}</b>/10</span>
                    <span className="text-xs text-ink-secondary">Qualität <b className="text-ink-primary">{avg('quality')}</b>/5</span>
                    <span className="text-xs text-ink-secondary">{answers.length} Antworten</span>
                    <span className="text-ink-tertiary transition group-open:rotate-180" aria-hidden="true">⌄</span>
                  </summary>
                  <div className="mt-2 overflow-x-auto">
                    {answers.length > 0 && (
                      <table className="table-list table-compact min-w-[560px]">
                        <thead><tr><th>Spieler</th><th className="text-right">Anstrengung</th><th className="text-right">Qualität</th><th className="text-right">Eigene Leistung</th><th className="text-right">Minuten</th><th>Kommentar</th></tr></thead>
                        <tbody>
                          {answers.map((a) => (
                            <tr key={a.id}>
                              <td>{nameOf(byPlayer.get(a.playerId)!)}</td>
                              {a.attended ? (
                                <>
                                  <td className="text-right">{a.rpe ?? '—'}</td><td className="text-right">{a.quality ?? '—'}</td>
                                  <td className="text-right">{a.performance ?? '—'}</td><td className="text-right">{a.minutes ?? '—'}</td>
                                  <td className="text-ink-secondary">{a.comment}<ExtraAnswers raw={a.extra} medical={medical} /></td>
                                </>
                              ) : <td colSpan={5} className="text-ink-tertiary">nicht dabei</td>}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                    {missing.length > 0 && <p className="text-xs text-ink-secondary mt-2"><span className="font-medium text-ink-primary">Ohne Antwort:</span> {missing.map(nameOf).join(', ')}</p>}
                  </div>
                </details>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

// Antworten auf eigene Fragen der Mannschaft
function ExtraAnswers({ raw, medical }: { raw: unknown; medical: boolean }) {
  const list = readExtra(raw).filter((a) => medical || !a.medicalOnly)
  if (list.length === 0) return null
  return (
    <ul className="text-xs text-ink-secondary space-y-0.5 mt-0.5">
      {list.map((a) => <li key={a.id}>{a.text} <span className="text-ink-primary font-medium">{extraValue(a)}</span></li>)}
    </ul>
  )
}

async function Sessions({ team }: { team: SurveyTeam }) {
  const today = berlinNow().day
  const list = await loadSessions([team], today, addDays(today, HORIZON_DAYS - 1))
  return (
    <SurveySessions
      teamId={team.id}
      teamOn={team.sessionFeedbackEnabled}
      today={today}
      sessions={list.map((s) => ({
        kind: s.kind, id: s.id, day: s.day, weekday: isoWeekday(s.day), startTime: s.startTime, endTime: s.endTime,
        title: s.title, override: s.override, active: s.active, cancelled: s.cancelled, auto: s.auto,
      }))}
    />
  )
}

async function Questions({ team, teamIds }: { team: SurveyTeam; teamIds: string[] }) {
  const others = await prisma.team.findMany({
    where: { id: { in: teamIds.filter((id) => id !== team.id) }, surveyQuestions: { not: Prisma.DbNull } },
    select: { id: true, name: true, category: true, season: true, seasonType: true, archived: true, surveyQuestions: true },
    orderBy: [{ archived: 'asc' }, { category: 'asc' }],
  })
  return (
    <SurveyQuestionsEditor
      key={team.id}
      teamId={team.id}
      initial={readQuestions(team.surveyQuestions)}
      others={others.map((t) => ({ id: t.id, label: `${teamLabel(t)}${t.archived ? ' (archiviert)' : ''}`, questions: readQuestions(t.surveyQuestions) }))}
    />
  )
}

async function Players({ team }: { team: SurveyTeam }) {
  const today = berlinNow().day
  const players = await teamPlayers(team.id)
  const teams = await prisma.team.findMany({
    where: { id: { in: Array.from(new Set(players.flatMap(playerTeamIds))) } }, select: { id: true, surveyQuestions: true, archived: true },
  })
  const h = headers()
  const host = h.get('x-forwarded-host') ?? h.get('host')
  const origin = `${h.get('x-forwarded-proto') ?? 'http'}://${host}`
  const push = new Set(
    (await prisma.pushSubscription.findMany({ where: { playerId: { in: players.map((p) => p.id) } }, select: { playerId: true } })).map((s) => s.playerId),
  )
  return (
    <SurveyPlayers
      teamId={team.id}
      rows={players.map((p) => {
        const status = partOf(p, today)
        const agree = questionsToAgree(teams.filter((t) => playerTeamIds(p).includes(t.id)))
        const a = p.surveyAccess
        return {
          newForParents: a?.guardianConsentAt ? agree.filter((q) => !a.guardianQuestions.includes(q.key)).map((q) => q.text) : [],
          id: p.id, name: nameOf(p), firstName: p.firstName, status, statusLabel: PARTICIPATION_LABEL[status],
          minor: ageOn(p.birthDate, today) < 18,
          guardian: p.surveyAccess?.guardianConsentAt
            ? `${dayLabel(dateToDay(p.surveyAccess.guardianConsentAt))}${p.surveyAccess.guardianConsentBy ? `, ${p.surveyAccess.guardianConsentBy}` : ''}`
            : null,
          locked: p.surveyAccess?.locked ?? false,
          push: push.has(p.id),
          url: p.surveyAccess ? `${origin}/f/${p.surveyAccess.token}` : null,
        }
      })}
    />
  )
}
