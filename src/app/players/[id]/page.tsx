import { notFound } from 'next/navigation'
import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import {
  auditFieldLabel,
  auditValueDisplay,
  calculateAge,
  formatDate,
  initials,
  positionLabel,
  statusLabel,
  statusUntilLabel,
  occasionLabel,
  teamLabel,
  topicLabel,
  testTypeLabel,
  absenceTypeLabel,
  availabilityReasonLabel,
  ATHLETIC_TESTS,
  SKILL_FIELDS,
} from '@/lib/labels'
import { PlayerTrendChart } from '@/components/PlayerTrendChart'
import { PlayerDevelopmentChart } from '@/components/PlayerDevelopmentChart'
import { buildPlayerSeries } from '@/lib/development'
import { CharacterBars } from '@/components/CharacterBars'
import { NewTestForm } from '@/components/NewTestForm'
import { NewConversationForm } from '@/components/NewConversationForm'
import { ConversationList, type ConversationRow } from '@/components/ConversationList'
import { PlayerAttentionAction } from '@/components/PlayerAttentionAction'
import { NoAccess } from '@/components/NoAccess'
import { ProfileRadar, type RadarPoint } from '@/components/ProfileRadar'
import { NewSkillAssessmentForm } from '@/components/NewSkillAssessmentForm'
import { NewCharacterRatingForm } from '@/components/NewCharacterRatingForm'
import { AbsenceManager, type AbsenceRow } from '@/components/AbsenceManager'
import { AvailabilityManager, type AvailabilityRow } from '@/components/AvailabilityManager'
import { NotesThread } from '@/components/NotesThread'
import { DeleteEntryButton } from '@/components/DeleteEntryButton'
import { PlayerArchiveAction } from '@/components/PlayerArchiveAction'
import { PlayerInjuryAction } from '@/components/PlayerInjuryAction'
import { RememberPlayer } from '@/components/CommandPalette'
import { trendDirection, trendArrow, trendClass } from '@/lib/metrics'
import { getPerms } from '@/lib/permissions'
import { canAccessTeam, getSession } from '@/lib/session'
import { playerTeamIds } from '@/lib/playerTeams'
import { PlayerSurveyCard } from '@/components/PlayerSurveyCard'
import { cornerRolesInclude, loadCornerJobs, toRoleViews } from '@/lib/corner'
import { PlayerCornerRoles } from '@/components/PlayerCornerRoles'

export const dynamic = 'force-dynamic'

function isoOrNull(d: Date | null | undefined): string | null {
  return d ? d.toISOString().slice(0, 10) : null
}

const statusColor: Record<string, string> = {
  AVAILABLE: 'pill-success',
  INJURED: 'pill-danger',
  ILL: 'pill-warn',
  RETURNING: 'pill-warn',
  SUSPENDED: 'pill-danger',
  INACTIVE: '',
}

const TABS = [
  { key: 'uebersicht', label: 'Übersicht' },
  { key: 'gesundheit', label: 'Gesundheit' },
  { key: 'leistung', label: 'Leistung' },
  { key: 'gespraeche', label: 'Gespräche' },
  { key: 'verlauf', label: 'Verlauf' },
] as const
type TabKey = (typeof TABS)[number]['key']

export default async function PlayerPage({
  params,
  searchParams,
}: {
  params: { id: string }
  searchParams: { tab?: string; neu?: string }
}) {
  const player = await prisma.player.findUnique({
    where: { id: params.id },
    include: {
      team: true,
      anthropometry: { orderBy: { measuredAt: 'desc' } },
      athleticTests: { orderBy: { testedAt: 'desc' } },
      ...cornerRolesInclude,
      gameStats: { orderBy: { date: 'desc' } },
      conversations: { orderBy: { date: 'desc' }, include: { ledBy: true } },
      characterRatings: { orderBy: { ratedAt: 'desc' } },
      skillAssessments: { orderBy: { date: 'desc' } },
      audits: { orderBy: { changedAt: 'desc' }, take: 50 },
      teamMemberships: { orderBy: { fromDate: 'desc' } },
      absences: {
        orderBy: { startDate: 'desc' },
        include: {
          updates: { orderBy: { date: 'asc' } },
          messages: { orderBy: { createdAt: 'asc' } },
        },
      },
      availabilities: { orderBy: { startDate: 'desc' } },
    },
  })
  if (!player) notFound()
  // Profil nur für Personen mit Zugriff auf eine Mannschaft des Spielers
  const session = getSession()
  if (!playerTeamIds(player).some((id) => canAccessTeam(session, id))) notFound()

  const availabilityRows: AvailabilityRow[] = player.availabilities.map((a) => ({
    id: a.id,
    reason: a.reason,
    startDate: a.startDate.toISOString().slice(0, 10),
    endDate: a.endDate ? a.endDate.toISOString().slice(0, 10) : null,
    note: a.note,
  }))

  const absenceRows: AbsenceRow[] = player.absences.map((a) => ({
    id: a.id,
    type: a.type,
    startDate: a.startDate.toISOString().slice(0, 10),
    expectedReturn: isoOrNull(a.expectedReturn),
    actualReturn: isoOrNull(a.actualReturn),
    bodyRegion: a.bodyRegion,
    bodySide: a.bodySide,
    diagnosis: a.diagnosis,
    notes: a.notes,
    rtpStage: a.rtpStage,
    trainingCleared: a.trainingCleared,
    restrictions: a.restrictions,
    updates: a.updates.map((u) => ({
      id: u.id,
      date: u.date.toISOString().slice(0, 10),
      note: u.note,
      expectedReturn: isoOrNull(u.expectedReturn),
    })),
    messages: a.messages.map((m) => ({
      id: m.id,
      authorName: m.authorName,
      authorRole: m.authorRole,
      body: m.body,
      createdAt: m.createdAt.toISOString().slice(0, 10),
    })),
  }))

  const conversationRows: ConversationRow[] = player.conversations.map((c) => ({
    id: c.id,
    date: c.date.toISOString().slice(0, 10),
    topic: c.topic,
    mood: c.mood,
    summary: c.summary,
    notes: c.notes,
    agreements: c.agreements,
    tags: c.tags,
    confidential: c.confidential,
    ledByName: c.ledBy?.name ?? null,
  }))

  const allTeams = await prisma.team.findMany()
  const teamMap: Record<string, string> = Object.fromEntries(
    allTeams.map((t) => [t.id, `${t.category} · ${t.name}`]),
  )
  const extraTeams = allTeams.filter((t) => player.extraTeamIds.includes(t.id))
  const perms = await getPerms()
  if (!perms.KADER.view) return <NoAccess area="Kader" />
  const medical = perms.MEDICAL.view
  const editable = perms.KADER.edit
  const cornerJobs = await loadCornerJobs()

  const lastAnth = player.anthropometry[0]
  const lastChar = player.characterRatings[0]
  const ratingHistory = player.gameStats
    .filter((g) => g.coachRating != null)
    .map((g) => ({ date: g.date, value: g.coachRating as number }))
    .reverse()
  const iftSeries = player.athleticTests
    .filter((t) => t.testType === 'IFT_30_15')
    .map((t) => ({ date: t.testedAt, value: t.value }))
    .reverse()

  // Pro kanonischem Test: letzter Wert + Trend ggü. vorletztem
  const athleticSummary = ATHLETIC_TESTS.map((def) => {
    const series = player.athleticTests.filter((t) => t.testType === def.type)
    const latest = series[0]
    const prev = series[1]
    return {
      def,
      latest: latest?.value ?? null,
      prev: prev?.value ?? null,
      prevDate: prev?.testedAt ?? null,
      date: latest?.testedAt ?? null,
      unit: latest?.unit ?? def.unit,
      trend: trendDirection(latest?.value, prev?.value, def.better),
    }
  })

  const rated = player.gameStats.filter((g) => g.coachRating != null)
  const avgRating = rated.length
    ? (rated.reduce((s, g) => s + (g.coachRating ?? 0), 0) / rated.length).toFixed(1)
    : '—'
  const untilText = statusUntilLabel(player.status, player.statusUntil)

  // Skill-Profil (1–10): aktuelle vs. vorherige Bewertung fürs Netzdiagramm
  const skillNow = player.skillAssessments[0]
  const skillPrev = player.skillAssessments[1]
  const skillRadar: RadarPoint[] = skillNow
    ? SKILL_FIELDS.flatMap(([k, label]) => {
        const a = (skillNow as Record<string, unknown>)[k] as number | null
        const b = skillPrev ? ((skillPrev as Record<string, unknown>)[k] as number | null) : null
        if (a == null && b == null) return []
        return [{ axis: label, a: a ?? null, b: b ?? null }]
      })
    : []

  const tab: TabKey = TABS.some((t) => t.key === searchParams.tab) ? (searchParams.tab as TabKey) : 'uebersicht'
  const neu = searchParams.neu ?? ''
  const todayIso = new Date().toISOString().slice(0, 10)
  const openAbsences = absenceRows.filter((a) => !a.actualReturn)
  const currentAvail = availabilityRows.find((a) => a.startDate <= todayIso && (!a.endDate || a.endDate >= todayIso))
  const nextAvail = availabilityRows
    .filter((a) => a.startDate > todayIso)
    .sort((a, b) => a.startDate.localeCompare(b.startDate))[0]
  const counts: Partial<Record<TabKey, number>> = {
    gesundheit: openAbsences.length + availabilityRows.filter((a) => !a.endDate || a.endDate >= todayIso).length,
    leistung: player.athleticTests.length + player.skillAssessments.length,
    gespraeche: player.conversations.length + player.characterRatings.length,
  }

  // Letzte Ereignisse quer über alle Bereiche (Übersicht)
  type Ev = { date: Date; label: string; detail: string; tab: TabKey }
  const events: Ev[] = [
    ...player.conversations.slice(0, 5).map((c) => ({
      date: c.date, label: 'Gespräch', detail: `${topicLabel(c.topic)} · ${c.summary}`, tab: 'gespraeche' as TabKey,
    })),
    ...player.athleticTests.slice(0, 5).map((t) => ({
      date: t.testedAt, label: 'Athletik', detail: `${testTypeLabel(t.testType)}: ${t.value} ${t.unit}`, tab: 'leistung' as TabKey,
    })),
    ...player.skillAssessments.slice(0, 3).map((a) => ({
      date: a.date, label: 'Bewertung', detail: `${occasionLabel(a.occasion)}${a.overall != null ? ` · Gesamteindruck ${a.overall}/100` : ''}`, tab: 'leistung' as TabKey,
    })),
    ...player.characterRatings.slice(0, 2).map((c) => ({
      date: c.ratedAt, label: 'Charakter', detail: c.notes ?? 'Charakter-Bewertung', tab: 'gespraeche' as TabKey,
    })),
    ...player.absences.slice(0, 3).map((a) => ({
      date: a.startDate, label: 'Ausfall', detail: `${absenceTypeLabel(a.type)}${medical && a.diagnosis ? ` · ${a.diagnosis}` : ''}${a.actualReturn ? ' (beendet)' : ''}`, tab: 'gesundheit' as TabKey,
    })),
    ...player.gameStats.filter((g) => g.coachRating != null).slice(0, 3).map((g) => ({
      date: g.date, label: 'Coach-Score', detail: `${g.coachRating}${g.opponent ? ` · gegen ${g.opponent}` : ''}`, tab: 'leistung' as TabKey,
    })),
  ]
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .slice(0, 6)

  const lastTest = player.athleticTests[0]
  const lastConv = player.conversations[0]

  return (
    <div>
      <RememberPlayer
        id={player.id}
        name={`${player.firstName} ${player.lastName}`}
        sub={`${teamLabel(player.team)} · ${positionLabel(player.position)}`}
      />
      <Link href="/" className="text-xs text-ink-secondary hover:underline mb-3 inline-block">
        ← zurück zum Kader
      </Link>

      {/* Kopf */}
      <div className="card mb-3">
        {player.needsAttention && (
          <div className="mb-3 flex items-start gap-2 rounded-md border border-danger-text/40 bg-danger-bg/50 px-3 py-2">
            <span className="text-base leading-none mt-0.5">⚠</span>
            <div className="text-sm text-danger-text">
              <span className="font-medium">Zu klären:</span>{' '}
              {player.attentionNote || 'Hier ist etwas Wichtiges offen.'}
            </div>
          </div>
        )}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex items-center gap-4 flex-1 min-w-0">
            <div className="w-14 h-14 shrink-0 rounded-full bg-accent-bg text-accent flex items-center justify-center text-base font-medium">
              {initials(player.firstName, player.lastName)}
            </div>
            <div className="min-w-0">
              <h1 className="page-title">
                {player.firstName} {player.lastName}
                {player.jerseyNumber != null && (
                  <span className="ml-2 text-base font-medium text-ink-tertiary">#{player.jerseyNumber}</span>
                )}
              </h1>
              <div className="text-sm text-ink-secondary">
                {player.team.color && (
                  <span className="inline-block w-2.5 h-2.5 rounded-full mr-1.5 align-middle" style={{ backgroundColor: player.team.color }} aria-hidden="true" />
                )}
                {teamLabel(player.team)}
                {extraTeams.length > 0 && ` + ${extraTeams.map((t) => t.category).join(' + ')}`}
                {player.subTeam && <> · <span className="font-medium text-ink-primary">{player.subTeam}</span></>}
                {' · '}{positionLabel(player.position)}
                {player.altPosition && ` (alt. ${positionLabel(player.altPosition)})`}
                {' · '}{calculateAge(player.birthDate)} J. (*{formatDate(player.birthDate)})
                {player.phone && (
                  <>
                    {' · '}
                    <a href={`tel:${player.phone}`} className="hover:text-accent">☎ {player.phone}</a>
                  </>
                )}
              </div>
              <div className="mt-2 flex gap-1.5 flex-wrap items-center">
                {medical && player.status !== 'INACTIVE' ? (
                  <PlayerInjuryAction
                    variant="badge"
                    playerId={player.id}
                    playerName={`${player.firstName} ${player.lastName}`}
                    status={player.status}
                    badgeLabel={statusLabel(player.status)}
                    badgeClass={statusColor[player.status] ?? ''}
                  />
                ) : (
                  <span className={`pill ${statusColor[player.status] ?? ''}`}>{statusLabel(player.status)}</span>
                )}
                {player.isCaptain && <span className="pill pill-info">Kapitänin</span>}
                {untilText && <span className="text-xs text-ink-secondary">{untilText}</span>}
                {medical && player.statusNote && (
                  <span className="text-xs text-ink-tertiary">· {player.statusNote}</span>
                )}
              </div>
              <div className="mt-2">
                <PlayerCornerRoles
                  playerId={player.id}
                  jobs={cornerJobs}
                  roles={toRoleViews(player.cornerRoles)}
                  editable={perms.WECHSELPLAN.edit}
                />
              </div>
              {player.status === 'INACTIVE' && (player.leftReason || player.leftAt) && (
                <div className="text-xs text-danger-text mt-1">
                  Archiviert{player.leftAt ? ` am ${formatDate(player.leftAt)}` : ''}
                  {player.leftReason ? ` · ${player.leftReason}` : ''}
                </div>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 sm:justify-end">
            {editable && <Link href={`/players/${player.id}/edit`} className="btn">Bearbeiten</Link>}
            {editable && (
              <PlayerAttentionAction
                playerId={player.id}
                playerName={`${player.firstName} ${player.lastName}`}
                needsAttention={player.needsAttention}
                attentionNote={player.attentionNote}
                variant="button"
              />
            )}
            <PlayerArchiveAction
              playerId={player.id}
              playerName={`${player.firstName} ${player.lastName}`}
              archived={player.status === 'INACTIVE'}
            />
          </div>
        </div>
      </div>

      {/* Reiter */}
      <nav className="profile-tabs mb-4" aria-label="Bereiche des Profils">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={t.key === 'uebersicht' ? `/players/${player.id}` : `/players/${player.id}?tab=${t.key}`}
            scroll={false}
            className={`profile-tab ${tab === t.key ? 'profile-tab-active' : ''}`}
            aria-current={tab === t.key ? 'page' : undefined}
          >
            {t.label}
            {counts[t.key] ? <span className="profile-tab-count">{counts[t.key]}</span> : null}
          </Link>
        ))}
      </nav>

      {tab === 'uebersicht' && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
            <Metric label="Coach-Score Ø" value={avgRating} sub={rated.length ? `über ${rated.length} Einheiten` : 'noch keine Bewertung'} />
            <Metric label="Spiele / Einheiten" value={String(player.gameStats.length)} />
            <Metric label="Letzter Athletik-Test" value={lastTest ? formatDate(lastTest.testedAt) : '—'} sub={lastTest ? testTypeLabel(lastTest.testType) : undefined} />
            <Metric label="Letztes Gespräch" value={lastConv ? formatDate(lastConv.date) : '—'} sub={lastConv ? topicLabel(lastConv.topic) : undefined} />
          </div>

          <div className="grid md:grid-cols-2 gap-4 mb-4">
            <div className="card">
              <h3 className="section-title">Verfügbarkeit</h3>
              <ul className="text-sm space-y-1.5">
                <li>
                  <span className={`pill ${statusColor[player.status] ?? ''}`}>{statusLabel(player.status)}</span>
                  {untilText && <span className="text-ink-secondary ml-2">{untilText}</span>}
                </li>
                {currentAvail && (
                  <li className="text-ink-secondary">
                    Abwesend: {availabilityReasonLabel(currentAvail.reason)}
                    {currentAvail.endDate ? ` bis ${formatDate(currentAvail.endDate)}` : ''}
                  </li>
                )}
                {nextAvail && (
                  <li className="text-ink-secondary">
                    Geplant: {availabilityReasonLabel(nextAvail.reason)} ab {formatDate(nextAvail.startDate)}
                  </li>
                )}
                {!currentAvail && !nextAvail && player.status === 'AVAILABLE' && (
                  <li className="text-ink-tertiary">Keine Ausfälle oder geplanten Abwesenheiten.</li>
                )}
              </ul>
              <Link href={`/players/${player.id}?tab=gesundheit`} scroll={false} className="text-xs text-accent-light hover:underline mt-3 inline-block">
                Gesundheit &amp; Abwesenheiten →
              </Link>
            </div>

            <div className="card">
              <h3 className="section-title">Zuletzt</h3>
              {events.length === 0 ? (
                <EmptyHint text="Noch keine Einträge. Lege einen Test, eine Bewertung oder ein Gespräch an." />
              ) : (
                <ul className="space-y-2">
                  {events.map((e, i) => (
                    <li key={i} className="text-sm flex gap-3">
                      <span className="text-xs text-ink-tertiary w-20 shrink-0 tabular-nums pt-0.5">{formatDate(e.date)}</span>
                      <Link href={`/players/${player.id}?tab=${e.tab}`} scroll={false} className="min-w-0 hover:text-accent-light">
                        <span className="font-medium">{e.label}</span>
                        <span className="text-ink-secondary"> · {e.detail}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {editable && (
            <div className="mb-4">
              <NotesThread entityType="PLAYER" entityId={player.id} teamId={player.teamId} />
            </div>
          )}

          {skillRadar.length >= 3 ? (
            <div className="card mb-4">
              <h3 className="section-title">Skill-Profil</h3>
              <ProfileRadar
                data={skillRadar}
                nameA={`Aktuell (${formatDate(player.skillAssessments[0].date)})`}
                nameB={player.skillAssessments[1] ? `Vorher (${formatDate(player.skillAssessments[1].date)})` : 'Vorher (keine)'}
                max={10}
                height={280}
              />
            </div>
          ) : (ratingHistory.length > 1 || iftSeries.length > 1) ? (
            <div className="card mb-4">
              <h3 className="section-title">Leistungsverlauf</h3>
              <PlayerTrendChart ratings={ratingHistory} ift={iftSeries} />
            </div>
          ) : null}
        </>
      )}

      {tab === 'gesundheit' && (
        <>
          {perms.FRAGEBOGEN.view && <PlayerSurveyCard playerId={player.id} medical={medical} />}
          {editable ? (
            <div className="card mb-4">
              <h3 className="section-title">{medical ? 'Ausfälle & Verletzungen' : 'Ausfälle & Reha-Status'}</h3>
              {!medical && (
                <p className="text-[11px] text-ink-tertiary mb-2">
                  Medizinische Details nur für Physio/Admin.
                </p>
              )}
              <AbsenceManager
                playerId={player.id}
                absences={absenceRows}
                medical={medical}
                editable={editable}
                defaultOpen={neu === 'verletzung'}
              />
            </div>
          ) : (
            <div className="card mb-4">
              <h3 className="section-title">Verfügbarkeit</h3>
              <p className="text-sm text-ink-secondary">
                Aktueller Status: <span className="font-medium">{statusLabel(player.status)}</span>
                {openAbsences.length > 0 && ' · aktuell nicht verfügbar'}
              </p>
            </div>
          )}
          <div className="card mb-4">
            <h3 className="section-title">Abwesenheiten</h3>
            <p className="text-[11px] text-ink-tertiary mb-2">Urlaub, Schule, Arbeit, Lehrgang – getrennt von Verletzung und Krankheit.</p>
            <AvailabilityManager
              playerId={player.id}
              entries={availabilityRows}
              editable={editable}
              defaultOpen={neu === 'abwesenheit'}
            />
          </div>
        </>
      )}

      {tab === 'leistung' && (
        <>
          <div className="grid md:grid-cols-2 gap-4 mb-4">
            <div className="card">
              <h3 className="section-title">Athletik-Tests</h3>
              <NewTestForm playerId={player.id} defaultOpen={neu === 'test'} />
              {player.athleticTests.length === 0 ? (
                <EmptyHint text="Noch keine Tests. Am schnellsten geht ein ganzer Testtag unter Athletik → „Testtag erfassen“." />
              ) : (
                <>
                  <table className="table-list mt-3">
                    <thead>
                      <tr>
                        <th>Test</th>
                        <th className="text-right">Letzter Wert</th>
                        <th className="text-right">Vorheriger</th>
                        <th className="text-center">Trend</th>
                      </tr>
                    </thead>
                    <tbody>
                      {athleticSummary.map((s) => (
                        <tr key={s.def.type}>
                          <td>{s.def.label}</td>
                          <td className="text-right">
                            {s.latest != null ? `${s.latest} ${s.unit}` : '—'}
                            {s.date && <span className="block text-[10px] text-ink-tertiary">{formatDate(s.date)}</span>}
                          </td>
                          <td className="text-right text-ink-secondary">
                            {s.prev != null ? `${s.prev} ${s.unit}` : '—'}
                            {s.prevDate && <span className="block text-[10px] text-ink-tertiary">{formatDate(s.prevDate)}</span>}
                          </td>
                          <td className={`text-center ${trendClass(s.trend)}`}>{trendArrow(s.trend) || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="text-[11px] text-ink-tertiary mt-2">
                    Trend ggü. vorheriger Messung: <span className="text-success">▲ besser</span> ·{' '}
                    <span className="text-danger">▼ schlechter</span>
                  </p>
                </>
              )}
            </div>

            <div className="card">
              <h3 className="section-title">Anthropometrie</h3>
              {lastAnth ? (
                <table className="table-list">
                  <tbody>
                    <tr><td>Größe</td><td className="text-right">{lastAnth.height ?? '—'} cm</td></tr>
                    <tr><td>Gewicht</td><td className="text-right">{lastAnth.weight ?? '—'} kg</td></tr>
                    <tr><td>KFA</td><td className="text-right">{lastAnth.bodyFatPct ?? '—'} %</td></tr>
                    <tr><td>Spannweite</td><td className="text-right">{lastAnth.wingspan ?? '—'} cm</td></tr>
                    <tr><td>Letzte Messung</td><td className="text-right">{formatDate(lastAnth.measuredAt)} ({player.anthropometry.length} gesamt)</td></tr>
                  </tbody>
                </table>
              ) : (
                <EmptyHint text="Noch keine Messung erfasst." />
              )}
            </div>
          </div>

          <div className="card mb-4">
            <h3 className="section-title">Entwicklung</h3>
            <PlayerDevelopmentChart series={buildPlayerSeries(player)} />
          </div>

          {(ratingHistory.length > 0 || iftSeries.length > 0) && (
            <div className="card mb-4">
              <h3 className="section-title">Coach-Score &amp; Ausdauer</h3>
              <PlayerTrendChart ratings={ratingHistory} ift={iftSeries} />
            </div>
          )}

          <div className="card mb-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 className="section-title mb-0">Skill-Bewertungen</h3>
              {editable && <NewSkillAssessmentForm playerId={player.id} />}
            </div>
            {skillRadar.length >= 3 && (
              <div className="border border-border-tertiary rounded-md p-3 mb-3">
                <ProfileRadar
                  data={skillRadar}
                  nameA={`Aktuell (${formatDate(player.skillAssessments[0].date)})`}
                  nameB={player.skillAssessments[1] ? `Vorher (${formatDate(player.skillAssessments[1].date)})` : 'Vorher (keine)'}
                  max={10}
                  height={280}
                />
              </div>
            )}
            {player.skillAssessments.length === 0 ? (
              <EmptyHint text="Noch keine Skill-Bewertung. Bewertet wird je Testspiel, Ligaspiel oder als allgemeiner Eindruck (0–10)." />
            ) : (
              <div className="space-y-3">
                {player.skillAssessments.slice(0, 10).map((a) => (
                  <div key={a.id} className="border border-border-tertiary rounded-md p-3">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-sm font-medium">
                        {occasionLabel(a.occasion)}
                        {a.overall != null && <span className="ml-2 pill pill-info">Gesamteindruck {a.overall}/100</span>}
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="text-xs text-ink-secondary">{formatDate(a.date)}</span>
                        <DeleteEntryButton url={`/api/skill-assessments/${a.id}`} label="×" />
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1 text-sm">
                      {SKILL_FIELDS.map(([k, label]) => {
                        const v = (a as Record<string, unknown>)[k] as number | null
                        return (
                          <div key={k} className="flex justify-between">
                            <span className="text-ink-secondary">{label}</span>
                            <span className={v == null ? 'text-ink-tertiary' : 'font-medium'}>{v == null ? 'n.b.' : v.toFixed(1)}</span>
                          </div>
                        )
                      })}
                    </div>
                    {a.strengths && (
                      <div className="text-sm mt-2"><span className="text-ink-tertiary text-xs">Außergewöhnliche Stärken: </span>{a.strengths}</div>
                    )}
                    {a.developmentAreas && (
                      <div className="text-sm mt-1"><span className="text-ink-tertiary text-xs">Entwicklungsfelder: </span>{a.developmentAreas}</div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {tab === 'gespraeche' && (
        <>
          <div className="card mb-4">
            <h3 className="section-title">Gespräche</h3>
            {editable && <NewConversationForm playerId={player.id} defaultOpen={neu === 'gespraech'} />}
            <div className="mt-4">
              <ConversationList conversations={conversationRows} editable={editable} />
            </div>
          </div>
          <div className="card mb-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 className="section-title mb-0">Charakter</h3>
              {editable && <NewCharacterRatingForm playerId={player.id} />}
            </div>
            {lastChar ? (
              <CharacterBars rating={lastChar} />
            ) : (
              <EmptyHint text="Noch keine Charakter-Bewertung (Führung, Coachability, Resilienz …)." />
            )}
            {player.characterRatings.length > 0 && (
              <table className="table-list mt-3">
                <thead><tr><th>Datum</th><th>Notiz</th><th></th></tr></thead>
                <tbody>
                  {player.characterRatings.map((cr) => (
                    <tr key={cr.id}>
                      <td className="text-ink-secondary">{formatDate(cr.ratedAt)}</td>
                      <td className="text-ink-secondary">{cr.notes ?? '—'}</td>
                      <td className="text-right"><DeleteEntryButton url={`/api/character-ratings/${cr.id}`} label="×" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {tab === 'verlauf' && (
        <>
          <div className="card mb-4">
            <h3 className="section-title">Mannschaften</h3>
            <table className="table-list">
              <thead>
                <tr><th>Mannschaft</th><th>von</th><th>bis</th></tr>
              </thead>
              <tbody>
                {player.teamMemberships.map((m) => (
                  <tr key={m.id}>
                    <td className="font-medium">
                      {m.teamLabel}
                      {!m.toDate && <span className="pill pill-success ml-2">aktuell</span>}
                    </td>
                    <td className="text-ink-secondary">{formatDate(m.fromDate)}</td>
                    <td className="text-ink-secondary">{m.toDate ? formatDate(m.toDate) : '—'}</td>
                  </tr>
                ))}
                {player.teamMemberships.length === 0 && (
                  <tr><td colSpan={3}>Noch keine Wechsel erfasst.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="card mb-4">
            <h3 className="section-title">Änderungen an Stammdaten</h3>
            <table className="table-list">
              <thead>
                <tr><th>Zeitpunkt</th><th>Feld</th><th>vorher</th><th>nachher</th></tr>
              </thead>
              <tbody>
                {player.audits.map((a) => (
                  <tr key={a.id}>
                    <td className="text-ink-secondary whitespace-nowrap">
                      {a.changedAt.toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="font-medium">{auditFieldLabel(a.field)}</td>
                    <td className="text-ink-secondary">{auditValueDisplay(a.field, a.oldValue, teamMap)}</td>
                    <td>{auditValueDisplay(a.field, a.newValue, teamMap)}</td>
                  </tr>
                ))}
                {player.audits.length === 0 && (
                  <tr><td colSpan={4}>Noch keine Änderungen erfasst.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}

function EmptyHint({ text }: { text: string }) {
  return <p className="text-sm text-ink-tertiary py-2">{text}</p>
}

function Metric({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="stat-tile">
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  )
}
