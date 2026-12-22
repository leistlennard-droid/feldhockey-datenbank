import { notFound } from 'next/navigation'
import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import {
  calculateAge,
  formatDate,
  positionShort,
  scoutingStatusLabel,
  scoutingAuditFieldLabel,
  scoutingAuditValueDisplay,
  scoutingTierLabel,
  scoutingPriorityLabel,
  scoutingRecommendationLabel,
  SCOUTING_CATEGORIES,
  COACH_CATEGORIES,
  coachOccasionLabel,
  coachRoleLabel,
  teamLabel,
} from '@/lib/labels'
import { getTeams } from '@/lib/team'
import { canAccessScoutingTarget } from '@/lib/access'
import { ScoutingTargetForm, type ScoutingInitial } from '@/components/ScoutingTargetForm'
import { NewScoutingReport } from '@/components/NewScoutingReport'
import { NotesThread } from '@/components/NotesThread'
import { DeleteEntryButton } from '@/components/DeleteEntryButton'
import { getPerms } from '@/lib/permissions'
import { NoAccess } from '@/components/NoAccess'

export const dynamic = 'force-dynamic'

const PIPELINE_ORDER = ['OBSERVING', 'CONTACT', 'TALKING', 'OFFER_MADE', 'SIGNED']

function isoDay(d: Date | null | undefined): string {
  return d ? d.toISOString().slice(0, 10) : ''
}

export default async function ScoutingDetailPage({ params }: { params: { id: string } }) {
  const t = await prisma.scoutingTarget.findUnique({
    where: { id: params.id },
    include: {
      reports: { orderBy: { date: 'desc' }, include: { scout: { select: { name: true } } } },
      audits: { orderBy: { changedAt: 'desc' }, take: 50 },
      team: true,
    },
  })
  if (!t) notFound()
  // Eintrag einer fremden Mannschaft → wie nicht vorhanden behandeln
  if (!(await canAccessScoutingTarget(t.id))) notFound()
  const staff = t.team?.kind === 'STAFF'

  const perms = await getPerms()
  if (!perms.SCOUTING.view) return <NoAccess area="Scouting" />
  const editable = perms.SCOUTING.edit
  const allTeams = await getTeams()
  const teamOptions = allTeams
    .filter((x) => (x.kind === 'STAFF') === staff && (!x.archived || x.id === t.teamId))
    .map((x) => ({ id: x.id, label: teamLabel(x, { withName: true }) }))
  const squads = Array.from(
    new Set(allTeams.filter((x) => x.kind === 'PLAYERS' && !x.archived).map((x) => x.category)),
  )
  const teamNames = Object.fromEntries(allTeams.map((x) => [x.id, teamLabel(x, { withName: true })]))

  const initial: ScoutingInitial = {
    id: t.id,
    teamId: t.teamId ?? '',
    firstName: t.firstName,
    lastName: t.lastName,
    birthDate: isoDay(t.birthDate),
    position: t.position,
    currentClub: t.currentClub,
    status: t.status,
    fitScore: t.fitScore != null ? String(t.fitScore) : '',
    tier: t.tier ?? '',
    priority: String(t.priority ?? 2),
    strengths: t.strengths.join(', '),
    weaknesses: t.weaknesses.join(', '),
    notes: t.notes ?? '',
    coachRole: t.coachRole ?? '',
    license: t.license ?? '',
    targetTeam: t.targetTeam ?? '',
    availableFrom: isoDay(t.availableFrom),
    contact: t.contact ?? '',
    experience: t.experience ?? '',
    conditions: t.conditions ?? '',
  }

  return (
    <div>
      <Link href={staff ? '/scouting?art=trainer' : '/scouting'} className="text-xs text-ink-secondary hover:underline mb-3 inline-block">
        ← zurück zum Scouting
      </Link>

      <div className="card mb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-danger-bg text-danger-text flex items-center justify-center text-sm font-medium">
            {t.firstName[0]}{t.lastName[0]}
          </div>
          <div className="flex-1">
            <h1 className="page-title">{t.firstName} {t.lastName}</h1>
            <div className="text-sm text-ink-secondary">
              {staff ? (
                t.targetTeam && <span className="pill pill-info mr-1.5">für {t.targetTeam}</span>
              ) : t.team ? (
                <span className="pill pill-info mr-1.5">für {teamLabel(t.team)}</span>
              ) : (
                <span className="pill pill-warn mr-1.5">keiner Mannschaft zugeordnet</span>
              )}
              {staff ? coachRoleLabel(t.coachRole) : positionShort(t.position)} · {t.currentClub}
              {staff && t.license && ` · ${t.license}`}
              {t.birthDate && ` · ${calculateAge(t.birthDate)} J.`} · Status:{' '}
              {scoutingStatusLabel(t.status)}
              {staff && t.availableFrom && ` · verfügbar ab ${formatDate(t.availableFrom)}`}
            </div>
            <div className="flex gap-1 mt-2 max-w-md">
              {PIPELINE_ORDER.map((s, i) => {
                const reached = PIPELINE_ORDER.indexOf(t.status) >= i
                return <div key={s} className={`h-1 flex-1 rounded ${reached ? 'bg-accent' : 'bg-bg-secondary'}`}></div>
              })}
            </div>
            <div className="text-[11px] text-ink-secondary mt-1">
              Beobachten → Kontakt → Gespräch → Angebot → Verpflichtet
            </div>
          </div>
          <div className="text-right">
            <div className="text-[11px] text-ink-secondary">Fit</div>
            <div className="text-2xl font-medium text-accent">{t.fitScore ?? '—'}</div>
            <div className="text-[11px] text-ink-secondary mt-1">
              Tier: <strong>{scoutingTierLabel(t.tier)}</strong> · Prio:{' '}
              <strong>{scoutingPriorityLabel(t.priority)}</strong>
            </div>
            {editable && (
              <div className="mt-3">
                <DeleteEntryButton
                  url={`/api/scouting/${t.id}`}
                  redirectTo={staff ? '/scouting?art=trainer' : '/scouting'}
                  confirmText={`${t.firstName} ${t.lastName} endgültig aus dem Scouting löschen?\n\nAlle Reports und der Änderungsverlauf werden mitgelöscht. Das kann NICHT rückgängig gemacht werden.`}
                  label={staff ? 'Eintrag löschen' : 'Spielerin löschen'}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4 mb-4">
        <div className="card">
          <h3 className="section-title">Daten bearbeiten</h3>
          <p className="text-xs text-ink-secondary mb-2">
            Jede Änderung wird unten im Änderungsverlauf protokolliert.
          </p>
          <ScoutingTargetForm initial={initial} teams={teamOptions} staff={staff} squads={squads} />
        </div>

        <div className="card">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
            <h3 className="section-title mb-0">{staff ? 'Berichte' : 'Reports'}</h3>
            <NewScoutingReport targetId={t.id} staff={staff} />
          </div>
          {t.reports.map((r) => {
            const cats = (staff ? COACH_CATEGORIES : SCOUTING_CATEGORIES)
              .map(([k, l]) => [l, (r as Record<string, unknown>)[k]] as const)
              .filter(([, v]) => typeof v === 'number')
            return (
              <div key={r.id} className="py-2 border-b border-border-tertiary last:border-0">
                <div className="flex justify-between text-xs text-ink-secondary">
                  <span>{formatDate(r.date)}{r.occasion && ` · ${coachOccasionLabel(r.occasion)}`} · {r.context}{r.scout && ` · ${r.scout.name}`}</span>
                  <span className="pill pill-success">{r.rating.toFixed(1)}/10</span>
                </div>
                {cats.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {cats.map(([l, v]) => (
                      <span key={l} className="pill text-[10px]">{l}: {String(v)}</span>
                    ))}
                  </div>
                )}
                {r.recommendation && (
                  <div className="text-[11px] mt-1">
                    Empfehlung: <strong>{scoutingRecommendationLabel(r.recommendation)}</strong>
                  </div>
                )}
                {r.strengths && <div className="text-xs mt-1"><span className="text-ink-secondary">Stärken:</span> {r.strengths}</div>}
                {r.weaknesses && (
                  <div className="text-xs mt-1">
                    <span className="text-ink-secondary">{staff ? 'Risiken / offene Fragen' : 'Entwicklungsfelder'}:</span> {r.weaknesses}
                  </div>
                )}
                {r.notes && <div className="text-sm mt-1">{r.notes}</div>}
              </div>
            )
          })}
          {t.reports.length === 0 && <p className="text-sm text-ink-secondary mt-2">{staff ? 'Noch keine Berichte.' : 'Noch keine Reports.'}</p>}
        </div>
      </div>

      <div className="mb-4">
        <NotesThread entityType="SCOUT" entityId={t.id} title="Scouting-Notizen" />
      </div>

      <div className="card">
        <h3 className="section-title">Änderungsverlauf</h3>
        <table className="table-list">
          <thead>
            <tr><th>Zeitpunkt</th><th>Feld</th><th>vorher</th><th>nachher</th></tr>
          </thead>
          <tbody>
            {t.audits.map((a) => (
              <tr key={a.id}>
                <td className="text-ink-secondary whitespace-nowrap">
                  {a.changedAt.toLocaleString('de-DE', {
                    day: '2-digit', month: '2-digit', year: 'numeric',
                    hour: '2-digit', minute: '2-digit',
                  })}
                </td>
                <td className="font-medium">{scoutingAuditFieldLabel(a.field)}</td>
                <td className="text-ink-secondary">{scoutingAuditValueDisplay(a.field, a.oldValue, teamNames)}</td>
                <td>{scoutingAuditValueDisplay(a.field, a.newValue, teamNames)}</td>
              </tr>
            ))}
            {t.audits.length === 0 && (
              <tr><td colSpan={4} className="text-center text-ink-secondary py-4">Noch keine Änderungen erfasst.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
