import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import {
  calculateAge,
  COACH_CATEGORIES,
  coachOccasionLabel,
  coachRoleLabel,
  formatDate,
  scoutingAuditFieldLabel,
  scoutingAuditValueDisplay,
  scoutingRecommendationLabel,
  scoutingStatusLabel,
  teamLabel,
} from '@/lib/labels'
import { getTeams } from '@/lib/team'
import { canAccessScoutingTarget } from '@/lib/access'
import { getPerms } from '@/lib/permissions'
import { todayBerlin } from '@/lib/coach'
import { NoAccess } from '@/components/NoAccess'
import { CoachAgreements } from '@/components/CoachAgreements'
import { CoachTalks } from '@/components/CoachTalks'
import { CoachTeamToggle } from '@/components/CoachTeamToggle'
import { DeleteEntryButton } from '@/components/DeleteEntryButton'
import { NewScoutingReport } from '@/components/NewScoutingReport'
import { NotesThread } from '@/components/NotesThread'
import { ScoutingTargetForm } from '@/components/ScoutingTargetForm'

export const dynamic = 'force-dynamic'

const isoDay = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : '')

export default async function CoachDetailPage({ params }: { params: { id: string } }) {
  if (!(await canAccessScoutingTarget(params.id))) notFound()
  const perms = await getPerms()
  if (!perms.SCOUTING.view) return <NoAccess area="Trainer" />
  const editable = perms.SCOUTING.edit

  const t = await prisma.scoutingTarget.findUnique({
    where: { id: params.id },
    include: {
      reports: { orderBy: { date: 'desc' }, include: { scout: { select: { name: true } } } },
      audits: { orderBy: { changedAt: 'desc' }, take: 50 },
      coachTalks: { orderBy: [{ date: 'desc' }, { createdAt: 'desc' }], include: { agreements: true } },
      coachAgreements: { orderBy: [{ dueDate: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }] },
      team: true,
    },
  })
  if (!t) notFound()
  if (t.team?.kind !== 'STAFF') redirect(`/scouting/${t.id}`)

  const allTeams = await getTeams()
  const teamOptions = allTeams
    .filter((x) => x.kind === 'STAFF' && (!x.archived || x.id === t.teamId))
    .map((x) => ({ id: x.id, label: teamLabel(x, { withName: true }) }))
  const squads = Array.from(
    new Set(allTeams.filter((x) => x.kind === 'PLAYERS' && !x.archived).map((x) => x.category)),
  )
  const teamNames = Object.fromEntries(allTeams.map((x) => [x.id, teamLabel(x, { withName: true })]))
  const today = todayBerlin()
  const facts = (
    [
      ['Kontakt', t.contact],
      ['Verfügbar ab', !t.inClub && t.availableFrom ? formatDate(t.availableFrom) : null],
      ['Stationen', t.experience],
      ['Rahmenbedingungen', t.conditions],
      ['Stärken', t.strengths.join(', ')],
      ['Entwicklungsfelder', t.weaknesses.join(', ')],
      ['Notizen', t.notes],
    ] as const
  ).filter(([, v]) => v)

  return (
    <div>
      <Link href={t.inClub ? '/trainer' : '/trainer?tab=kandidaten'} className="text-xs text-ink-secondary hover:underline mb-3 inline-block">
        ← zurück zu {t.inClub ? 'Trainerteam' : 'Kandidaten'}
      </Link>

      <div className="card mb-4 flex flex-wrap items-center gap-3">
        <div className="w-12 h-12 shrink-0 rounded-full bg-area-trainer/15 text-area-trainer flex items-center justify-center text-sm font-medium">
          {t.firstName[0]}{t.lastName[0]}
        </div>
        <div className="flex-1 min-w-[200px]">
          <h1 className="page-title">{t.firstName} {t.lastName}</h1>
          <div className="text-sm text-ink-secondary">
            <span className="pill mr-1.5">{t.inClub ? 'Trainerteam' : `Kandidat/in · ${scoutingStatusLabel(t.status)}`}</span>
            {[
              coachRoleLabel(t.coachRole),
              t.targetTeam && (t.inClub ? t.targetTeam : `für ${t.targetTeam}`),
              !t.inClub && t.currentClub,
              t.license,
              t.birthDate && `${calculateAge(t.birthDate)} J.`,
            ].filter(Boolean).join(' · ')}
          </div>
        </div>
        {editable && <CoachTeamToggle id={t.id} inClub={t.inClub} primary={!t.inClub && t.status === 'SIGNED'} />}
      </div>

      <div className="grid md:grid-cols-2 gap-4 mb-4 items-start">
        <div className="card">
          <CoachTalks
            targetId={t.id}
            today={today}
            editable={editable}
            talks={t.coachTalks.map((k) => ({
              id: k.id,
              date: isoDay(k.date),
              kind: k.kind,
              participants: k.participants,
              summary: k.summary,
              authorName: k.authorName,
              agreements: k.agreements.map((a) => ({ id: a.id, text: a.text, owner: a.owner, status: a.status })),
            }))}
          />
        </div>
        <div className="card">
          <CoachAgreements
            targetId={t.id}
            today={today}
            editable={editable}
            rows={t.coachAgreements.map((a) => ({
              id: a.id,
              text: a.text,
              owner: a.owner,
              dueDate: isoDay(a.dueDate) || null,
              status: a.status,
              closedAt: isoDay(a.closedAt) || null,
            }))}
          />
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4 mb-4 items-start">
        <div className="card">
          <h3 className="section-title">Stammdaten</h3>
          {facts.length > 0 ? (
            <dl className="space-y-1.5 text-sm">
              {facts.map(([l, v]) => (
                <div key={l}>
                  <dt className="text-xs text-ink-secondary">{l}</dt>
                  <dd className="whitespace-pre-wrap break-words">{v}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-sm text-ink-secondary">Noch keine weiteren Angaben.</p>
          )}
          {editable && (
            <details className="mt-3">
              <summary className="text-xs text-ink-secondary cursor-pointer mb-2">Stammdaten bearbeiten</summary>
              <ScoutingTargetForm
                key={String(t.inClub) + t.status}
                teams={teamOptions}
                staff
                inClub={t.inClub}
                squads={squads}
                initial={{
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
                  priority: String(t.priority),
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
                }}
              />
              <div className="mt-3 text-right">
                <DeleteEntryButton
                  url={`/api/scouting/${t.id}`}
                  redirectTo={t.inClub ? '/trainer' : '/trainer?tab=kandidaten'}
                  confirmText={`${t.firstName} ${t.lastName} endgültig löschen?\n\nAlle Gespräche, Vereinbarungen, Berichte und der Änderungsverlauf werden mitgelöscht. Das kann NICHT rückgängig gemacht werden.`}
                  label="Eintrag löschen"
                />
              </div>
            </details>
          )}
        </div>

        <div className="card">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
            <h3 className="section-title mb-0">Berichte</h3>
            {editable && <NewScoutingReport targetId={t.id} staff />}
          </div>
          {t.reports.map((r) => (
            <div key={r.id} className="py-2 border-b border-border-tertiary last:border-0">
              <div className="flex justify-between gap-2 text-xs text-ink-secondary">
                <span>
                  {[formatDate(r.date), coachOccasionLabel(r.occasion), r.context, r.scout?.name].filter(Boolean).join(' · ')}
                </span>
                <span className="pill pill-success shrink-0">{r.rating.toFixed(1)}/10</span>
              </div>
              <div className="flex flex-wrap gap-1 mt-1">
                {COACH_CATEGORIES.filter(([k]) => r[k] != null).map(([k, l]) => (
                  <span key={k} className="pill text-[10px]">{l}: {r[k]}</span>
                ))}
              </div>
              {r.recommendation && (
                <div className="text-[11px] mt-1">Empfehlung: <strong>{scoutingRecommendationLabel(r.recommendation)}</strong></div>
              )}
              {r.strengths && <div className="text-xs mt-1"><span className="text-ink-secondary">Stärken:</span> {r.strengths}</div>}
              {r.weaknesses && <div className="text-xs mt-1"><span className="text-ink-secondary">Risiken / offene Fragen:</span> {r.weaknesses}</div>}
              {r.notes && <div className="text-sm mt-1">{r.notes}</div>}
            </div>
          ))}
          {t.reports.length === 0 && <p className="text-sm text-ink-secondary mt-2">Noch keine Berichte.</p>}
        </div>
      </div>

      <div className="mb-4">
        <NotesThread entityType="SCOUT" entityId={t.id} title="Interne Notizen" />
      </div>

      {t.audits.length > 0 && (
        <details className="card">
          <summary className="section-title mb-0 cursor-pointer">Änderungsverlauf ({t.audits.length})</summary>
          <div className="overflow-x-auto mt-3">
            <table className="table-list">
              <thead>
                <tr><th>Zeitpunkt</th><th>Feld</th><th>vorher</th><th>nachher</th></tr>
              </thead>
              <tbody>
                {t.audits.map((a) => (
                  <tr key={a.id}>
                    <td className="text-ink-secondary whitespace-nowrap">
                      {a.changedAt.toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Berlin' })}
                    </td>
                    <td className="font-medium">{scoutingAuditFieldLabel(a.field)}</td>
                    <td className="text-ink-secondary">{scoutingAuditValueDisplay(a.field, a.oldValue, teamNames)}</td>
                    <td>{scoutingAuditValueDisplay(a.field, a.newValue, teamNames)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  )
}
