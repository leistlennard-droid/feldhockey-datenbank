import { notFound } from 'next/navigation'
import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { inTeams } from '@/lib/playerTeams'
import {
  formatDate,
  planPhaseKindLabel,
  planIntensityLabel,
  planKeyDateTypeLabel,
  DEFAULT_MICRO_TEMPLATE,
  type MicroSlot,
} from '@/lib/labels'
import { DeleteEntryButton } from '@/components/DeleteEntryButton'
import { SeasonPlanManager } from '@/components/SeasonPlanManager'
import { TrainingUnits, type SUnit } from '@/components/TrainingUnits'
import { NotesThread } from '@/components/NotesThread'
import type { UnitBlock } from '@/components/TrainingUnitForm'

export const dynamic = 'force-dynamic'

function isoWeek(d: Date): string {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
  const day = (t.getUTCDay() + 6) % 7
  t.setUTCDate(t.getUTCDate() - day + 3)
  const firstThu = new Date(Date.UTC(t.getUTCFullYear(), 0, 4))
  const week =
    1 + Math.round(((t.getTime() - firstThu.getTime()) / 86400000 - 3 + ((firstThu.getUTCDay() + 6) % 7)) / 7)
  return `KW ${week} / ${t.getUTCFullYear()}`
}

export default async function SeasonPlanDetail({ params }: { params: { id: string } }) {
  const plan = await prisma.seasonPlan.findUnique({
    where: { id: params.id },
    include: {
      phases: { orderBy: { startDate: 'asc' } },
      keyDates: { orderBy: { date: 'asc' } },
      units: { orderBy: { date: 'asc' }, include: { phase: true } },
    },
  })
  if (!plan) notFound()

  const micro = ((plan.microTemplate as unknown as MicroSlot[]) ?? DEFAULT_MICRO_TEMPLATE)

  // Verzahnung: nicht verfügbare Spielerinnen je Einheit-Datum (Verletzung/Ausfall)
  const players = plan.teamId
    ? await prisma.player.findMany({
        where: { ...inTeams(plan.teamId), leftAt: null },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          absences: {
            select: { startDate: true, actualReturn: true, rtpStage: true, trainingCleared: true, restrictions: true },
          },
        },
      })
    : []
  const unavailableOn = (d: Date) =>
    players.filter((p) =>
      p.absences.some(
        (a) => a.startDate <= d && (a.actualReturn == null || a.actualReturn >= d),
      ),
    ).length

  // Aktuelle Trainings-Einschränkungen (offene Ausfälle, nicht freigegeben)
  const restricted = players
    .map((p) => {
      const open = p.absences.find((a) => a.actualReturn == null)
      if (!open || (open.trainingCleared && open.rtpStage === 'MATCH_FIT')) return null
      return {
        name: `${p.firstName} ${p.lastName}`,
        cleared: open.trainingCleared,
        restrictions: open.restrictions,
      }
    })
    .filter((x): x is { name: string; cleared: boolean; restrictions: string | null } => !!x)

  const sKeyDates = plan.keyDates.map((k) => ({
    dateISO: new Date(k.date).toISOString().slice(0, 10),
    label: k.label,
    type: k.type,
  }))
  const phaseOpts = plan.phases.map((p) => ({ id: p.id, name: p.name }))
  const sUnits: SUnit[] = plan.units.map((u) => {
    const d = new Date(u.date)
    return {
      id: u.id,
      dateISO: d.toISOString().slice(0, 10),
      dateLabel: formatDate(d),
      week: isoWeek(d),
      focus: u.focus ?? '',
      content: u.content ?? '',
      load: u.load ?? null,
      phaseId: u.phaseId ?? null,
      phaseLabel: u.phase ? planPhaseKindLabel(u.phase.kind) : null,
      na: plan.teamId ? unavailableOn(d) : null,
      notes: u.notes ?? '',
      cancelled: u.cancelled,
      blocks: ((u.blocks as unknown as UnitBlock[]) ?? []),
    }
  })

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <Link href="/training" className="text-xs text-ink-secondary hover:underline">
          ← zurück zu Training
        </Link>
        <Link href={`/training/${plan.id}/print`} className="btn text-xs">
          PDF / Drucken
        </Link>
      </div>

      <div className="card mb-4">
        <h1 className="page-title">{plan.name}</h1>
        <p className="text-sm text-ink-secondary">
          Saison {plan.season}
          {plan.subTeam && ` · ${plan.subTeam}`}
          {plan.trainingGroup && ` · ${plan.trainingGroup}`}
          {' · '}{plan.units.length} Einheiten · {plan.phases.length} Phasen
        </p>
        {restricted.length > 0 && (
          <div className="mt-3 rounded-md border border-warn/40 bg-warn-bg px-3 py-2 text-sm">
            <span className="font-medium">Einschränkungen im Kader:</span>{' '}
            {restricted.map((r, i) => (
              <span key={i}>
                {i > 0 && ' · '}
                {r.name}
                {r.restrictions ? ` (${r.restrictions})` : r.cleared ? '' : ' (nicht freigegeben)'}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="grid md:grid-cols-2 gap-4 mb-4">
        <div className="card">
          <h3 className="section-title">Phasen (Makrozyklus)</h3>
          {plan.phases.length === 0 && <p className="text-sm text-ink-secondary">Noch keine Phasen.</p>}
          {plan.phases.map((ph) => (
            <div key={ph.id} className="flex items-center justify-between py-1.5 border-b border-border-tertiary last:border-0 text-sm">
              <div>
                <span className="font-medium">{ph.name}</span>{' '}
                <span className="text-ink-secondary">
                  · {planPhaseKindLabel(ph.kind)} · {formatDate(ph.startDate)}–{formatDate(ph.endDate)} · Int.: {planIntensityLabel(ph.intensity)}
                </span>
              </div>
              <DeleteEntryButton url={`/api/season-plans/${plan.id}/phases?phaseId=${ph.id}`} label="×" confirmText="Phase löschen?" />
            </div>
          ))}
        </div>

        <div className="card">
          <h3 className="section-title">Schlüsseltermine</h3>
          {plan.keyDates.length === 0 && <p className="text-sm text-ink-secondary">Noch keine Termine.</p>}
          {plan.keyDates.map((kd) => (
            <div key={kd.id} className="flex items-center justify-between py-1.5 border-b border-border-tertiary last:border-0 text-sm">
              <div>
                <span className="font-medium">{formatDate(kd.date)}</span>{' '}
                <span className="text-ink-secondary">· {planKeyDateTypeLabel(kd.type)} · {kd.label}</span>
              </div>
              <DeleteEntryButton url={`/api/season-plans/${plan.id}/keydates?keyDateId=${kd.id}`} label="×" confirmText="Termin löschen?" />
            </div>
          ))}
        </div>
      </div>

      <SeasonPlanManager planId={plan.id} initialMicro={micro} />

      <TrainingUnits planId={plan.id} phases={phaseOpts} units={sUnits} keyDates={sKeyDates} />

      <div className="mt-4">
        <NotesThread entityType="UNIT" entityId={plan.id} teamId={plan.teamId} title="Trainings-Notizen &amp; Übergabe" />
      </div>
    </div>
  )
}
