import { notFound } from 'next/navigation'
import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { formatDate, planPhaseKindLabel, WEEKDAYS } from '@/lib/labels'
import { PrintButton } from '@/components/PrintButton'
import type { UnitBlock } from '@/components/TrainingUnitForm'

export const dynamic = 'force-dynamic'

const wd = (d: Date) => WEEKDAYS[(d.getUTCDay() + 6) % 7]

export default async function TrainingUnitPrint({ params }: { params: { id: string } }) {
  const u = await prisma.trainingUnit.findUnique({
    where: { id: params.id },
    include: { phase: true, plan: true },
  })
  if (!u) notFound()

  const blocks = (u.blocks as unknown as UnitBlock[]) ?? []
  const d = new Date(u.date)
  const backHref = u.seasonPlanId ? `/training/${u.seasonPlanId}` : '/training'

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-4 print:hidden">
        <Link href={backHref} className="text-xs text-ink-secondary hover:underline">
          ← zurück
        </Link>
        <PrintButton />
      </div>

      <h1 className="page-title">
        {u.focus || 'Trainingseinheit'}
      </h1>
      <p className="text-sm text-ink-secondary mb-1">
        {wd(d)} · {formatDate(d)}
        {u.plan && ` · ${u.plan.name}`}
        {u.phase && ` · ${planPhaseKindLabel(u.phase.kind)}`}
        {' · Last '}{u.load ?? '—'}/10
      </p>
      {u.content && <p className="text-sm mb-4">{u.content}</p>}

      {blocks.length === 0 && (
        <p className="text-sm text-ink-secondary">Keine Inhaltsblöcke hinterlegt.</p>
      )}

      <div className="space-y-3">
        {blocks.map((b, i) => (
          <div
            key={i}
            className="border border-border-tertiary rounded-md p-3 flex gap-3"
            style={{ breakInside: 'avoid' }}
          >
            {b.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={b.imageUrl}
                alt=""
                className="w-44 max-h-56 object-contain rounded border border-border-tertiary shrink-0 self-start"
              />
            )}
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline justify-between gap-2 mb-1">
                <div className="font-medium">
                  {b.part}{b.title ? ` — ${b.title}` : ''}
                </div>
                <div className="text-sm text-ink-secondary shrink-0">
                  {b.minutes != null ? `${b.minutes} Min.` : ''}
                </div>
              </div>
              {b.desc && (
                <div className="text-sm text-ink-primary whitespace-pre-wrap">{b.desc}</div>
              )}
            </div>
          </div>
        ))}
      </div>

      {u.notes && (
        <div className="text-sm text-ink-secondary mt-4">
          <span className="font-medium">Notizen: </span>
          {u.notes}
        </div>
      )}
    </div>
  )
}
