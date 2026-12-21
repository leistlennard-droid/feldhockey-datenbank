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
  seasonTypeLabel,
  occasionLabel,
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
import { trendDirection, trendArrow, trendClass } from '@/lib/metrics'
import { getPerms } from '@/lib/permissions'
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

export default async function PlayerPage({ params }: { params: { id: string } }) {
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

  return (
    <div>
      <Link href="/" className="text-xs text-ink-secondary hover:underline mb-3 inline-block">
        ← zurück zum Kader
      </Link>

      {/* Header */}
      <div className="card mb-4">
        {player.needsAttention && (
          <div className="mb-3 flex items-start gap-2 rounded-md border border-danger-text/40 bg-danger-bg/50 px-3 py-2">
            <span className="text-base leading-none mt-0.5">⚠</span>
            <div className="text-sm text-danger-text">
              <span className="font-medium">Zu klären:</span>{' '}
              {player.attentionNote || 'Hier ist etwas Wichtiges offen.'}
            </div>
          </div>
        )}
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-accent-bg text-accent flex items-center justify-center text-base font-medium">
            {initials(player.firstName, player.lastName)}
          </div>
          <div className="flex-1">
            <h1 className="page-title">
              {player.firstName} {player.lastName}
              {player.isCaptain && <span className="ml-2 text-sm text-warn">©</span>}
            </h1>
            <div className="text-sm text-ink-secondary">
              {player.team.category}{player.team.seasonType ? ` · ${seasonTypeLabel(player.team.seasonType)}` : ''} ·{' '}
              {player.team.name}
              {player.subTeam && <> · <span className="font-medium text-ink-primary">{player.subTeam}</span></>}
              {' · '}{positionLabel(player.position)}
              {player.altPosition && ` (alt. ${positionLabel(player.altPosition)})`} · *
              {formatDate(player.birthDate)} · {calculateAge(player.birthDate)} J.
              {player.phone && (
                <>
                  {' · '}
                  <a href={`tel:${player.phone}`} className="hover:text-accent">
                    ☎ {player.phone}
                  </a>
                </>
              )}
            </div>
            <div className="mt-2 flex gap-1.5 flex-wrap items-center">
              {player.jerseyNumber && <span className="pill">#{player.jerseyNumber}</span>}
              {player.isCaptain && <span className="pill pill-info">Kapitänin</span>}
              <span className={`pill ${statusColor[player.status] ?? ''}`}>
                {statusLabel(player.status)}
              </span>
              {untilText && <span className="text-xs text-ink-secondary">· {untilText}</span>}
            </div>
            {medical && player.statusNote && (
              <div className="text-xs text-ink-tertiary mt-1">{player.statusNote}</div>
            )}
            {player.status === 'INACTIVE' && (player.leftReason || player.leftAt) && (
              <div className="text-xs text-danger-text mt-1">
                Archiviert{player.leftAt ? ` am ${formatDate(player.leftAt)}` : ''}
                {player.leftReason ? ` · ${player.leftReason}` : ''}
              </div>
            )}
            <div className="mt-2">
              <PlayerCornerRoles
                playerId={player.id}
                jobs={cornerJobs}
                roles={toRoleViews(player.cornerRoles)}
                editable={perms.WECHSELPLAN.edit}
              />
            </div>
          </div>
          <div className="flex flex-col gap-2 items-end">
            <Link href={`/players/${player.id}/edit`} className="btn">Stammdaten bearbeiten</Link>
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
        <p className="text-[11px] text-ink-tertiary mt-3">
          Status &amp; voraussichtliche Rückkehr werden über „Stammdaten bearbeiten“ gepflegt.
        </p>
      </div>

      {/* Ausfälle / Verletzungen — medizinische Daten nur für Physio/Admin */}
      {editable ? (
        <div className="card mb-4">
          <h3 className="section-title">{medical ? 'Ausfälle & Verletzungen' : 'Ausfälle & Reha-Status'}</h3>
          {!medical && (
            <p className="text-[11px] text-ink-tertiary mb-2">
              Reha-Stufe, Trainingsfreigabe, Einschränkungen &amp; Abstimmung — medizinische Details nur für Physio/Admin.
            </p>
          )}
          <AbsenceManager playerId={player.id} absences={absenceRows} medical={medical} editable={editable} />
        </div>
      ) : (
        <div className="card mb-4">
          <h3 className="section-title">Verfügbarkeit</h3>
          <p className="text-sm text-ink-secondary">
            Aktueller Status: <span className="font-medium">{statusLabel(player.status)}</span>
            {absenceRows.some((a) => !a.actualReturn) && ' · aktuell nicht verfügbar'}
          </p>
          <p className="text-[11px] text-ink-tertiary mt-1">
            Medizinische Details (Diagnosen, Verlauf) sind nur für Physio/Admin sichtbar.
          </p>
        </div>
      )}

      <div className="card mb-4">
        <h3 className="section-title">Abwesenheiten (Urlaub, LK-Fahrt, Arbeit …)</h3>
        <p className="text-[11px] text-ink-tertiary mb-2">Geplante Abwesenheiten — getrennt von Verletzungen/Krankheit.</p>
        <AvailabilityManager playerId={player.id} entries={availabilityRows} editable={editable} />
      </div>

      {editable && (
        <div className="mb-4">
          <NotesThread entityType="PLAYER" entityId={player.id} teamId={player.teamId} />
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <Metric label="Spiele Saison" value={String(player.gameStats.length)} />
        <Metric label="Coach-Score Ø" value={avgRating} sub={`über ${rated.length} bewertete`} />
      </div>

      <div className="grid md:grid-cols-2 gap-4 mb-4">
        <div className="card">
          <h3 className="section-title">Leistungsverlauf</h3>
          <PlayerTrendChart ratings={ratingHistory} ift={iftSeries} />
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
                <tr><td>Letzte Messung</td><td className="text-right">{formatDate(lastAnth.measuredAt)}</td></tr>
              </tbody>
            </table>
          ) : (
            <p className="text-sm text-ink-secondary">Noch keine Messung erfasst.</p>
          )}
          <p className="text-xs text-ink-tertiary mt-3">
            {player.anthropometry.length} Messungen insgesamt im System.
          </p>
        </div>
      </div>

      {/* Entwicklung (Verlauf) */}
      <div className="card mb-4">
        <h3 className="section-title">Entwicklung</h3>
        <p className="text-xs text-ink-secondary mb-3">
          Verlauf einer Kennzahl über die Zeit — Skill, Charakter, Gesamteindruck oder
          Athletik auswählen.
        </p>
        <PlayerDevelopmentChart series={buildPlayerSeries(player)} />
      </div>

      {/* Subjektive Coach-Daten */}
      <div className="card mb-4">
        <h3 className="section-title">Subjektive Bewertungen (Coach)</h3>
        <p className="text-xs text-ink-secondary mb-3">
          Skill-Bewertung je <strong>Testspiel / Ligaspiel / allgemeiner Eindruck</strong>{' '}
          (0–10, „nicht bewertet" möglich) plus außergewöhnliche Stärken &amp;
          Entwicklungsfelder. Zusätzlich: <strong>Charakter-Bewertung</strong>.
        </p>
        <div className="flex flex-wrap gap-2 mb-3">
          <NewSkillAssessmentForm playerId={player.id} />
          <NewCharacterRatingForm playerId={player.id} />
        </div>

        {skillRadar.length >= 3 && (
          <div className="border border-border-tertiary rounded-md p-3 mb-3">
            <ProfileRadar
              data={skillRadar}
              nameA={`Aktuell (${formatDate(player.skillAssessments[0].date)})`}
              nameB={
                player.skillAssessments[1]
                  ? `Vorher (${formatDate(player.skillAssessments[1].date)})`
                  : 'Vorher (keine)'
              }
              max={10}
              height={280}
            />
            <p className="text-[11px] text-ink-tertiary mt-1">
              Skill-Profil (1–10): aktuelle gegen vorherige Bewertung — zeigt, wo sich die
              Spielerin entwickelt hat.
            </p>
          </div>
        )}

        {player.skillAssessments.length === 0 ? (
          <p className="text-sm text-ink-secondary py-2">Noch keine Skill-Bewertung erfasst.</p>
        ) : (
          <div className="space-y-3">
            {player.skillAssessments.slice(0, 10).map((a) => (
              <div key={a.id} className="border border-border-tertiary rounded-md p-3">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm font-medium">
                    {occasionLabel(a.occasion)}
                    {a.overall != null && (
                      <span className="ml-2 pill pill-info">Gesamteindruck {a.overall}/100</span>
                    )}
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
                        <span className={v == null ? 'text-ink-tertiary' : 'font-medium'}>
                          {v == null ? 'n.b.' : v.toFixed(1)}
                        </span>
                      </div>
                    )
                  })}
                </div>
                {a.strengths && (
                  <div className="text-sm mt-2">
                    <span className="text-ink-tertiary text-xs">Außergewöhnliche Stärken: </span>
                    {a.strengths}
                  </div>
                )}
                {a.developmentAreas && (
                  <div className="text-sm mt-1">
                    <span className="text-ink-tertiary text-xs">Entwicklungsfelder: </span>
                    {a.developmentAreas}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid md:grid-cols-2 gap-4 mb-4">
        <div className="card">
          <h3 className="section-title">Charakterentwicklung</h3>
          {lastChar ? (
            <CharacterBars rating={lastChar} />
          ) : (
            <p className="text-sm text-ink-secondary">Noch keine Charakter-Bewertung erfasst.</p>
          )}
          {player.characterRatings.length > 0 && (
            <table className="table-list mt-3">
              <thead><tr><th>Datum</th><th>Notiz</th><th></th></tr></thead>
              <tbody>
                {player.characterRatings.map((cr) => (
                  <tr key={cr.id}>
                    <td className="text-ink-secondary">{formatDate(cr.ratedAt)}</td>
                    <td className="text-ink-secondary">{cr.notes ?? '—'}</td>
                    <td className="text-right">
                      <DeleteEntryButton url={`/api/character-ratings/${cr.id}`} label="×" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="text-xs text-ink-tertiary mt-2">
            Letzte Bewertung: {lastChar ? formatDate(lastChar.ratedAt) : '—'} · {player.characterRatings.length} insgesamt
          </p>
        </div>

        <div className="card">
          <h3 className="section-title">Athletik-Tests</h3>
          <NewTestForm playerId={player.id} />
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
        </div>
      </div>

      {/* Gespräche */}
      <div className="card">
        <h3 className="section-title">Gespräche</h3>
        {editable && <NewConversationForm playerId={player.id} />}
        <div className="mt-4">
          <ConversationList conversations={conversationRows} editable={editable} />
        </div>
      </div>

      {/* Team-Zugehörigkeit */}
      <div className="card mt-4">
        <h3 className="section-title">Team-Zugehörigkeit</h3>
        <p className="text-xs text-ink-secondary mb-2">
          In welchem Team die Spielerin wann gespielt hat. Wird beim Anlegen &amp;
          Teamwechsel automatisch fortgeschrieben — die Daten bleiben dabei erhalten.
        </p>
        <table className="table-list">
          <thead>
            <tr><th>Team</th><th>von</th><th>bis</th></tr>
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
              <tr><td colSpan={3} className="text-center text-ink-secondary py-4">Keine Einträge.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Änderungsverlauf Stammdaten */}
      <div className="card mt-4">
        <h3 className="section-title">Änderungsverlauf (Stammdaten)</h3>
        <p className="text-xs text-ink-secondary mb-2">
          Jede Änderung über „Stammdaten bearbeiten" wird hier protokolliert.
        </p>
        <table className="table-list">
          <thead>
            <tr><th>Zeitpunkt</th><th>Feld</th><th>vorher</th><th>nachher</th></tr>
          </thead>
          <tbody>
            {player.audits.map((a) => (
              <tr key={a.id}>
                <td className="text-ink-secondary whitespace-nowrap">
                  {a.changedAt.toLocaleString('de-DE', {
                    day: '2-digit', month: '2-digit', year: 'numeric',
                    hour: '2-digit', minute: '2-digit',
                  })}
                </td>
                <td className="font-medium">{auditFieldLabel(a.field)}</td>
                <td className="text-ink-secondary">{auditValueDisplay(a.field, a.oldValue, teamMap)}</td>
                <td>{auditValueDisplay(a.field, a.newValue, teamMap)}</td>
              </tr>
            ))}
            {player.audits.length === 0 && (
              <tr><td colSpan={4} className="text-center text-ink-secondary py-4">Noch keine Änderungen erfasst.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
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
