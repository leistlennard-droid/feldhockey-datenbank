import Link from 'next/link'
import { getSession } from '@/lib/session'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import {
  calculateAge,
  COACH_ROLES,
  formatDate,
  POSITIONS,
  scoutingStatusLabel,
  teamLabel,
} from '@/lib/labels'
import { getSelectedTeamId, getTeams, playerTeamWhere, scoutingTeamWhere } from '@/lib/team'
import { type ScoutingRow } from '@/components/ScoutingTable'
import { ScoutingViews } from '@/components/ScoutingBoard'
import { NewScoutingTargetForm } from '@/components/NewScoutingTargetForm'
import { getPerms } from '@/lib/permissions'
import { NoAccess } from '@/components/NoAccess'

export const dynamic = 'force-dynamic'

const TIER_W: Record<string, number> = { SOFORT: 0, PERSPEKTIVE: 1, BEOBACHTEN: 2 }
const FUNNEL = ['OBSERVING', 'CONTACT', 'TALKING', 'OFFER_MADE', 'SIGNED'] as const

export default async function ScoutingPage({ searchParams }: { searchParams: { art?: string } }) {
  const perms = await getPerms()
  if (!perms.SCOUTING.view) return <NoAccess area="Scouting" />
  const selectedTeamId = getSelectedTeamId()
  const allTeams = await getTeams()
  const teams = allTeams.filter((t) => !t.archived)
  const selectedTeam = teams.find((t) => t.id === selectedTeamId) ?? null
  // Trainerkandidaten und Spielerinnen werden nie gemischt: entweder über die
  // gewählte Mannschaft oder (bei „Alle“) über den Umschalter ?art=trainer.
  const staffTeams = teams.filter((t) => t.kind === 'STAFF')
  const staff = selectedTeam
    ? selectedTeam.kind === 'STAFF'
    : searchParams.art === 'trainer' && staffTeams.length > 0
  const formTeams = teams.filter((t) => (t.kind === 'STAFF') === staff)
  const squads = Array.from(new Set(teams.filter((t) => t.kind === 'PLAYERS').map((t) => t.category)))
  const teamScope: Prisma.ScoutingTargetWhereInput = {
    AND: [
      scoutingTeamWhere(),
      staff ? { team: { kind: 'STAFF' } } : { OR: [{ teamId: null }, { team: { kind: 'PLAYERS' } }] },
    ],
  }

  const [targets, activePlayers, avgAgg, unassigned] = await Promise.all([
    prisma.scoutingTarget.findMany({
      where: teamScope,
      include: {
        team: { select: { category: true, seasonType: true, season: true } },
        _count: { select: { reports: true } },
        // nur der jüngste Report (für „zuletzt" + Empfehlung) statt aller
        reports: {
          orderBy: { date: 'desc' },
          take: 1,
          select: { date: true, recommendation: true },
        },
      },
    }),
    // Kaderbedarf bezieht sich auf die gewählte Mannschaft (bzw. alle erlaubten)
    prisma.player.findMany({
      where: { leftAt: null, ...playerTeamWhere() },
      select: { position: true },
    }),
    prisma.scoutingReport.groupBy({
      by: ['targetId'],
      where: { target: teamScope },
      _avg: { rating: true },
    }),
    // Alt-Einträge ohne Mannschaft: nur relevant, wenn eine Mannschaft gewählt ist
    selectedTeam && !staff && getSession()?.teams === '*'
      ? prisma.scoutingTarget.count({ where: { teamId: null } })
      : Promise.resolve(0),
  ])
  const avgByTarget = new Map(avgAgg.map((a) => [a.targetId, a._avg.rating]))

  // Kaderbedarf je Position (aktiver Kader): wenig Tiefe = hoher Bedarf
  const posCount: Record<string, number> = {}
  for (const p of activePlayers) posCount[p.position] = (posCount[p.position] ?? 0) + 1
  const needOf = (pos: string): 'hoch' | 'mittel' | 'gering' => {
    const n = posCount[pos] ?? 0
    return n <= 1 ? 'hoch' : n === 2 ? 'mittel' : 'gering'
  }

  const rows: ScoutingRow[] = targets.map((t) => {
    const a = avgByTarget.get(t.id)
    const avgRating = a != null ? Math.round(a * 10) / 10 : null
    const last = t.reports[0]
    const tierW = t.tier ? TIER_W[t.tier] ?? 3 : 3
    const boardRank =
      tierW * 100000 +
      (t.priority ?? 2) * 10000 -
      Math.round((avgRating ?? 0) * 100) -
      (t.fitScore ?? 0)
    return {
      id: t.id,
      name: `${t.firstName} ${t.lastName}`,
      currentClub: t.currentClub,
      position: t.position,
      age: t.birthDate ? calculateAge(t.birthDate) : null,
      reports: t._count.reports,
      fitScore: t.fitScore ?? null,
      status: t.status,
      tier: t.tier ?? null,
      priority: t.priority ?? 2,
      avgRating,
      lastSeen: last ? formatDate(last.date) : null,
      recommendation: last?.recommendation ?? null,
      need: needOf(t.position),
      boardRank,
      team: t.team ? teamLabel(t.team) : null,
      coachRole: t.coachRole,
      license: t.license,
      targetTeam: t.targetTeam,
      availableFrom: t.availableFrom ? t.availableFrom.toISOString().slice(0, 10) : null,
    }
  })

  const total = targets.length
  const funnel = FUNNEL.map((s) => ({
    status: s,
    label: scoutingStatusLabel(s),
    count: targets.filter((t) => t.status === s).length,
  }))
  const pipelineBase = targets.filter(
    (t) => t.status !== 'ARCHIVED' && t.status !== 'REJECTED',
  ).length
  const signed = targets.filter((t) => t.status === 'SIGNED').length
  const conversion = pipelineBase > 0 ? Math.round((signed / pipelineBase) * 100) : 0

  const needRows = POSITIONS.filter((p) => p.value !== 'UNKNOWN').map((p) => ({
    label: p.label,
    short: p.short,
    count: posCount[p.value] ?? 0,
    need: needOf(p.value),
  }))

  const roleRows = COACH_ROLES.map(([value, label]) => {
    const open = targets.filter(
      (t) => t.coachRole === value && t.status !== 'ARCHIVED' && t.status !== 'REJECTED',
    )
    return { label, count: open.length, talking: open.filter((t) => t.status === 'TALKING' || t.status === 'OFFER_MADE').length }
  })

  return (
    <div>
      <h1 className="page-title mb-1">
        {staff ? 'Scouting · Trainer' : 'Scouting · Big Board'}
        {selectedTeam && <span className="text-ink-secondary font-normal"> · {teamLabel(selectedTeam)}</span>}
      </h1>
      <p className="page-subtitle mb-5">{staff ? 'Trainerkandidaten. Nur für Admins und ausdrücklich zugewiesene Personen sichtbar.' : selectedTeam ? 'Beobachtete Spielerinnen dieser Mannschaft.' : 'Alle Mannschaften. Oben eine Mannschaft wählen, um zu filtern.'}</p>

      {!selectedTeam && staffTeams.length > 0 && (
        <div className="inline-flex rounded-lg border border-border-tertiary p-0.5 mb-4 text-sm">
          {([[false, 'Spielerinnen', '/scouting'], [true, 'Trainer', '/scouting?art=trainer']] as const).map(([v, label, href]) => (
            <Link
              key={href}
              href={href}
              aria-current={staff === v ? 'page' : undefined}
              className={`px-3 py-1 rounded-md ${staff === v ? 'bg-bg-secondary font-medium text-ink-primary' : 'text-ink-secondary'}`}
            >
              {label}
            </Link>
          ))}
        </div>
      )}

      {unassigned > 0 && (
        <div className="card mb-4 border-warn/40 bg-warn-bg/40 text-sm">
          <strong>{unassigned} {unassigned === 1 ? 'Spielerin ist' : 'Spielerinnen sind'} noch keiner Mannschaft zugeordnet</strong>{' '}
          und {unassigned === 1 ? 'taucht' : 'tauchen'} hier deshalb nicht auf. Stelle oben auf „Alle
          Mannschaften“, öffne die Spielerin und wähle im Formular die Mannschaft.
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <Metric label="Beobachtungsliste" value={String(total)} sub={staff ? 'Kandidaten' : 'Spielerinnen'} />
        <Metric label="In Verhandlung" value={String(funnel[2].count)} sub="Status: Gespräch" />
        <Metric label="Verpflichtet" value={String(signed)} sub="kommende Saison" />
        <Metric label="Conversion" value={`${conversion}%`} sub="Pipeline → Verpflichtet" />
      </div>

      <div className="grid md:grid-cols-2 gap-4 mb-4">
        <div className="card">
          <h3 className="section-title">Pipeline-Funnel</h3>
          <div className="space-y-1.5">
            {funnel.map((f) => {
              const max = Math.max(1, ...funnel.map((x) => x.count))
              return (
                <div key={f.status} className="flex items-center gap-2 text-sm">
                  <span className="w-28 text-ink-secondary">{f.label}</span>
                  <div className="flex-1 bg-bg-secondary rounded h-3 overflow-hidden">
                    <div
                      className="h-full bg-accent"
                      style={{ width: `${(f.count / max) * 100}%` }}
                    />
                  </div>
                  <span className="w-6 text-right font-medium">{f.count}</span>
                </div>
              )
            })}
          </div>
        </div>

        {staff ? (
        <div className="card">
          <h3 className="section-title">Kandidaten je Rolle</h3>
          <div className="space-y-1 text-sm">
            {roleRows.map((r) => (
              <div key={r.label} className="flex items-center justify-between">
                <span className={r.count === 0 ? 'text-ink-tertiary' : ''}>{r.label}</span>
                <span className="flex items-center gap-2">
                  {r.talking > 0 && <span className="pill pill-info">{r.talking} in Verhandlung</span>}
                  <span className={r.count === 0 ? 'text-ink-tertiary' : 'font-medium'}>{r.count}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
        ) : (
        <div className="card">
          <h3 className="section-title">
            Kaderbedarf je Position
            {selectedTeam && <span className="text-xs font-normal text-ink-tertiary">({selectedTeam.category})</span>}
          </h3>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
            {needRows.map((n) => (
              <div key={n.short} className="flex items-center justify-between">
                <span>{n.label} <span className="text-ink-tertiary">({n.count})</span></span>
                <span
                  className={
                    n.need === 'hoch'
                      ? 'pill pill-danger'
                      : n.need === 'mittel'
                        ? 'pill pill-warn'
                        : 'pill'
                  }
                >
                  {n.need}
                </span>
              </div>
            ))}
          </div>
        </div>
        )}
      </div>

      <div className="card mb-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="section-title mb-0">{staff ? 'Kandidaten' : 'Big Board'}</h3>
          <NewScoutingTargetForm
            teams={formTeams.map((t) => ({ id: t.id, label: teamLabel(t, { withName: true }) }))}
            defaultTeamId={selectedTeamId}
            staff={staff}
            squads={squads}
          />
        </div>
        <ScoutingViews rows={rows} showTeam={!selectedTeam && (!staff || staffTeams.length > 1)} canEdit={perms.SCOUTING.edit} staff={staff} />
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
