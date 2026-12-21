'use client'

import { positionShort, ATHLETIC_TESTS } from '@/lib/labels'
import { trendArrow, trendClass, vsMedianClass, type Trend } from '@/lib/metrics'
import { SortableTable, type Column } from '@/components/SortableTable'

export type AthleticPlayerRow = {
  playerId: string
  name: string
  position: string
  values: Record<string, number | null>
  trends: Record<string, Trend>
  flags: Record<string, 'good' | 'bad' | 'mid' | null>
}

export type AthleticTestRow = {
  id: string
  date: string
  ts: number
  player: string
  test: string
  value: number
  unit: string
}

export function AthleticOverviewTable({
  rows,
  medians,
}: {
  rows: AthleticPlayerRow[]
  medians: Record<string, number | null>
}) {
  const columns: Column<AthleticPlayerRow>[] = [
    { key: 'name', label: 'Spielerin', value: (r) => r.name, render: (r) => <span className="font-medium">{r.name}</span> },
    { key: 'pos', label: 'Pos.', value: (r) => r.position, render: (r) => <span className="text-xs">{positionShort(r.position)}</span> },
    ...ATHLETIC_TESTS.map((t): Column<AthleticPlayerRow> => ({
      key: t.type,
      label: t.label,
      align: 'right',
      value: (r) => r.values[t.type] ?? null,
      render: (r) => {
        const v = r.values[t.type]
        if (v == null) return '—'
        return (
          <span className={vsMedianClass(r.flags[t.type])}>
            {v} {t.unit}
            <span className={`ml-1 text-[10px] ${trendClass(r.trends[t.type])}`}>
              {trendArrow(r.trends[t.type])}
            </span>
          </span>
        )
      },
    })),
  ]
  return (
    <>
      <SortableTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.playerId}
        initialSort={{ key: 'name', dir: 'asc' }}
        emptyText="Noch keine Tests im gewählten Zeitraum/Team."
      />
      {rows.length > 0 && (
      <div className="text-[11px] text-ink-tertiary mt-2 flex flex-wrap gap-x-4 gap-y-1">
        <span><span className="text-success font-medium">grün</span> = besser als Team-Median</span>
        <span><span className="text-danger">rot</span> = schlechter</span>
        <span><span className="text-success">▲</span>/<span className="text-danger">▼</span> Trend ggü. vorheriger Messung</span>
        <span>
          Median:{' '}
          {ATHLETIC_TESTS.map((t) => `${t.label} ${medians[t.type] ?? '—'}`).join(' · ')}
        </span>
      </div>
      )}
    </>
  )
}

export function AthleticAllTestsTable({ rows }: { rows: AthleticTestRow[] }) {
  const columns: Column<AthleticTestRow>[] = [
    { key: 'date', label: 'Datum', value: (r) => r.ts, render: (r) => <span className="text-ink-secondary">{r.date}</span> },
    { key: 'player', label: 'Spielerin', value: (r) => r.player, render: (r) => r.player },
    { key: 'test', label: 'Test', value: (r) => r.test, render: (r) => r.test },
    { key: 'value', label: 'Wert', align: 'right', value: (r) => r.value, render: (r) => `${r.value} ${r.unit}` },
  ]
  return (
    <SortableTable
      columns={columns}
      rows={rows}
      rowKey={(r) => r.id}
      initialSort={{ key: 'date', dir: 'desc' }}
      emptyText="Noch keine Tests in den letzten 90 Tagen."
    />
  )
}
