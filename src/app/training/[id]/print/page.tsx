import { notFound } from 'next/navigation'
import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import {
  formatDate,
  planPhaseKindLabel,
  planIntensityLabel,
  WEEKDAYS,
} from '@/lib/labels'
import { PrintButton } from '@/components/PrintButton'
import type { UnitBlock } from '@/components/TrainingUnitForm'

export const dynamic = 'force-dynamic'

const wd = (d: Date) => WEEKDAYS[(d.getUTCDay() + 6) % 7]

export default async function TrainingPrint({ params }: { params: { id: string } }) {
  const plan = await prisma.seasonPlan.findUnique({
    where: { id: params.id },
    include: {
      phases: { orderBy: { startDate: 'asc' } },
      units: { orderBy: { date: 'asc' }, include: { phase: true } },
    },
  })
  if (!plan) notFound()

  return (
    <div>
      <div className="flex items-center justify-between mb-4 print:hidden">
        <Link href={`/training/${plan.id}`} className="text-xs text-ink-secondary hover:underline">
          ← zurück zum Plan
        </Link>
        <PrintButton />
      </div>

      <h1 className="page-title">{plan.name}</h1>
      <p className="text-sm text-ink-secondary mb-4">
        Saison {plan.season}
        {plan.subTeam && ` · ${plan.subTeam}`}
        {plan.trainingGroup && ` · ${plan.trainingGroup}`}
        {' · '}{plan.units.length} Einheiten
      </p>

      {plan.phases.length > 0 && (
        <div className="mb-5 text-sm">
          <div className="font-medium mb-1">Phasen</div>
          {plan.phases.map((ph) => (
            <div key={ph.id} className="text-ink-secondary">
              {ph.name} · {planPhaseKindLabel(ph.kind)} · {formatDate(ph.startDate)}–
              {formatDate(ph.endDate)} · Intensität {planIntensityLabel(ph.intensity)}
            </div>
          ))}
        </div>
      )}

      {plan.units.length === 0 && (
        <p className="text-sm text-ink-secondary">Keine Trainingseinheiten vorhanden.</p>
      )}

      <div className="space-y-4">
        {plan.units.map((u) => {
          const blocks = (u.blocks as unknown as UnitBlock[]) ?? []
          const d = new Date(u.date)
          return (
            <div
              key={u.id}
              className="border border-border-tertiary rounded-md p-4"
              style={{ breakInside: 'avoid' }}
            >
              <div className="flex items-baseline justify-between border-b border-border-tertiary pb-2 mb-2">
                <div className="font-medium">
                  {wd(d)} · {formatDate(d)} — {u.focus || 'Trainingseinheit'}
                </div>
                <div className="text-sm text-ink-secondary">
                  {u.phase ? planPhaseKindLabel(u.phase.kind) + ' · ' : ''}
                  Last {u.load ?? '—'}/10
                </div>
              </div>
              {u.content && <div className="text-sm mb-2">{u.content}</div>}
              {blocks.length > 0 && (
                <table className="w-full text-sm">
                  <tbody>
                    {blocks.map((b, i) => (
                      <tr key={i} className="align-top border-b border-border-tertiary last:border-0">
                        <td className="py-1 pr-2 whitespace-nowrap font-medium w-28">{b.part}</td>
                        <td className="py-1 pr-2 whitespace-nowrap w-16 text-ink-secondary">
                          {b.minutes != null ? `${b.minutes} Min.` : ''}
                        </td>
                        <td className="py-1">
                          {b.title && <div className="font-medium">{b.title}</div>}
                          {b.desc && <div className="text-ink-secondary whitespace-pre-wrap">{b.desc}</div>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {u.notes && (
                <div className="text-sm text-ink-secondary mt-2">
                  <span className="font-medium">Notizen: </span>
                  {u.notes}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
