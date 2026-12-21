'use client'

import { useMemo, useState } from 'react'
import { DEV_METRICS, type Point } from '@/lib/development'
import { trendDirection, trendArrow, trendClass } from '@/lib/metrics'
import { SortableTable, type Column } from '@/components/SortableTable'
import { DumbbellChart } from '@/components/DumbbellChart'

export type DevPlayer = { id: string; name: string; series: Record<string, Point[]> }

const GROUPS: ('Skill' | 'Charakter' | 'Athletik')[] = ['Skill', 'Charakter', 'Athletik']

function fmt(v: number | null): string {
  if (v == null) return '—'
  return Number.isInteger(v) ? String(v) : v.toFixed(1)
}

type Row = {
  id: string
  name: string
  a: number | null
  b: number | null
  delta: number | null
}

export function DevelopmentView({ players }: { players: DevPlayer[] }) {
  const [key, setKey] = useState(DEV_METRICS[0].key)
  const [mode, setMode] = useState<'trend' | 'range'>('trend')
  const [view, setView] = useState<'chart' | 'table'>('chart')
  const [dateA, setDateA] = useState('')
  const [dateB, setDateB] = useState(new Date().toISOString().slice(0, 10))

  const metric = DEV_METRICS.find((m) => m.key === key)!

  const rows: Row[] = useMemo(() => {
    return players.map((p) => {
      const pts = p.series[key] ?? []
      let a: number | null = null
      let b: number | null = null
      if (mode === 'trend') {
        b = pts.length ? pts[pts.length - 1].value : null
        a = pts.length > 1 ? pts[pts.length - 2].value : null
      } else {
        const beforeA = dateA ? pts.filter((x) => x.date <= dateA) : pts.slice(0, 1)
        const beforeB = dateB ? pts.filter((x) => x.date <= dateB) : pts
        a = dateA
          ? (beforeA.length ? beforeA[beforeA.length - 1].value : null)
          : (pts.length ? pts[0].value : null)
        b = beforeB.length ? beforeB[beforeB.length - 1].value : null
      }
      const delta = a != null && b != null ? Number((b - a).toFixed(2)) : null
      return { id: p.id, name: p.name, a, b, delta }
    })
  }, [players, key, mode, dateA, dateB])

  const colA = mode === 'trend' ? 'Vorher' : `Stichtag A${dateA ? ` (${dateA})` : ' (erster)'}`
  const colB = mode === 'trend' ? 'Aktuell' : `Stichtag B${dateB ? ` (${dateB})` : ''}`

  const columns: Column<Row>[] = [
    { key: 'name', label: 'Spielerin', value: (r) => r.name, render: (r) => <span className="font-medium">{r.name}</span> },
    { key: 'a', label: colA, align: 'right', value: (r) => r.a, render: (r) => fmt(r.a) },
    { key: 'b', label: colB, align: 'right', value: (r) => r.b, render: (r) => fmt(r.b) },
    {
      key: 'delta',
      label: 'Δ / Trend',
      align: 'right',
      value: (r) => r.delta,
      render: (r) => {
        if (r.delta == null) return <span className="text-ink-tertiary">—</span>
        const dir = trendDirection(r.b, r.a, metric.better)
        const sign = r.delta > 0 ? '+' : ''
        return (
          <span className={trendClass(dir)}>
            {sign}{fmt(r.delta)} {trendArrow(dir)}
          </span>
        )
      },
    },
  ]

  return (
    <div>
      <div className="card mb-4">
        <div className="flex flex-wrap gap-3 items-end">
          <div>
            <label className="label">Kennzahl</label>
            <select className="select max-w-xs" value={key} onChange={(e) => setKey(e.target.value)}>
              {GROUPS.map((g) => (
                <optgroup key={g} label={g}>
                  {DEV_METRICS.filter((m) => m.group === g).map((m) => (
                    <option key={m.key} value={m.key}>{m.label}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Ansicht</label>
            <div className="flex gap-1">
              <button
                type="button"
                className={`btn ${mode === 'trend' ? 'btn-primary' : ''}`}
                onClick={() => setMode('trend')}
              >
                Aktuell &amp; Trend
              </button>
              <button
                type="button"
                className={`btn ${mode === 'range' ? 'btn-primary' : ''}`}
                onClick={() => setMode('range')}
              >
                Zeitraum A↔B
              </button>
            </div>
          </div>
          {mode === 'range' && (
            <>
              <div>
                <label className="label">Stichtag A</label>
                <input type="date" className="input" value={dateA} onChange={(e) => setDateA(e.target.value)} />
              </div>
              <div>
                <label className="label">Stichtag B</label>
                <input type="date" className="input" value={dateB} onChange={(e) => setDateB(e.target.value)} />
              </div>
            </>
          )}
        </div>
        <p className="text-[11px] text-ink-tertiary mt-2">
          {metric.label}{metric.unit ? ` (${metric.unit})` : ''} ·{' '}
          {metric.better === 'lower' ? 'niedriger = besser' : 'höher = besser'} ·{' '}
          <span className="text-success">▲ Verbesserung</span> ·{' '}
          <span className="text-danger">▼ Verschlechterung</span>
          {mode === 'range' && ' · A leer = erster erfasster Wert'}
        </p>
      </div>

      <div className="card">
        <div className="flex items-center justify-between mb-3">
          <h3 className="section-title mb-0">
            {metric.label}{metric.unit ? ` (${metric.unit})` : ''}
          </h3>
          <div className="flex gap-1">
            <button
              type="button"
              className={`btn text-xs ${view === 'chart' ? 'btn-primary' : ''}`}
              onClick={() => setView('chart')}
            >
              Grafik
            </button>
            <button
              type="button"
              className={`btn text-xs ${view === 'table' ? 'btn-primary' : ''}`}
              onClick={() => setView('table')}
            >
              Tabelle
            </button>
          </div>
        </div>

        {view === 'chart' ? (
          <DumbbellChart
            rows={rows}
            better={metric.better}
            unit={metric.unit}
            labelA={colA}
            labelB={colB}
          />
        ) : (
          <SortableTable
            columns={columns}
            rows={rows}
            rowKey={(r) => r.id}
            initialSort={{ key: 'delta', dir: 'desc' }}
            emptyText="Keine Spielerinnen im gewählten Team."
          />
        )}
      </div>
    </div>
  )
}
