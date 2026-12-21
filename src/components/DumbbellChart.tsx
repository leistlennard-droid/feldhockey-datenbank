'use client'

export type DumbbellRow = { id: string; name: string; a: number | null; b: number | null }

// Vorher → Aktuell je Spielerin. Grün = Verbesserung, Rot = Verschlechterung.
export function DumbbellChart({
  rows,
  better,
  unit,
  labelA = 'Vorher',
  labelB = 'Aktuell',
}: {
  rows: DumbbellRow[]
  better: 'higher' | 'lower'
  unit?: string
  labelA?: string
  labelB?: string
}) {
  const usable = rows.filter((r) => r.a != null && r.b != null) as { id: string; name: string; a: number; b: number }[]
  if (usable.length === 0) {
    return (
      <p className="text-sm text-ink-secondary py-2">
        Für diese Kennzahl gibt es noch keine zwei Messpunkte je Spielerin.
      </p>
    )
  }

  const values = usable.flatMap((r) => [r.a, r.b])
  const rawMin = Math.min(...values)
  const rawMax = Math.max(...values)
  const pad = (rawMax - rawMin || 1) * 0.12
  const min = rawMin - pad
  const max = rawMax + pad
  const pct = (v: number) => ((v - min) / (max - min)) * 100

  // stärkste Veränderung zuerst
  const sorted = [...usable].sort((x, y) => {
    const dx = better === 'higher' ? x.b - x.a : x.a - x.b
    const dy = better === 'higher' ? y.b - y.a : y.a - y.b
    return dy - dx
  })

  const fmt = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1))

  return (
    <div>
      <div className="flex items-center gap-4 text-[11px] text-ink-secondary mb-3">
        <span className="flex items-center gap-1">
          <span className="inline-block w-2.5 h-2.5 rounded-full bg-ink-tertiary" /> {labelA}
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block w-2.5 h-2.5 rounded-full bg-accent" /> {labelB}
        </span>
        <span className="text-success">— Verbesserung</span>
        <span className="text-danger">— Verschlechterung</span>
      </div>

      <div className="space-y-1.5">
        {sorted.map((r) => {
          const improved = better === 'higher' ? r.b >= r.a : r.b <= r.a
          const left = Math.min(pct(r.a), pct(r.b))
          const width = Math.abs(pct(r.b) - pct(r.a))
          const delta = r.b - r.a
          return (
            <div key={r.id} className="flex items-center gap-3">
              <div className="w-32 shrink-0 text-xs truncate" title={r.name}>{r.name}</div>
              <div className="relative flex-1 h-6">
                <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-border-tertiary" />
                <div
                  className={`absolute top-1/2 -translate-y-1/2 h-1.5 rounded-full ${improved ? 'bg-success' : 'bg-danger'}`}
                  style={{ left: `${left}%`, width: `${Math.max(width, 0.6)}%` }}
                />
                <div
                  className="absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-ink-tertiary"
                  style={{ left: `calc(${pct(r.a)}% - 5px)` }}
                  title={`${labelA}: ${fmt(r.a)}${unit ? ' ' + unit : ''}`}
                />
                <div
                  className="absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-accent ring-2 ring-bg-primary"
                  style={{ left: `calc(${pct(r.b)}% - 6px)` }}
                  title={`${labelB}: ${fmt(r.b)}${unit ? ' ' + unit : ''}`}
                />
              </div>
              <div className="w-28 shrink-0 text-right text-xs text-ink-secondary tabular-nums">
                {fmt(r.a)} → <span className="text-ink-primary">{fmt(r.b)}</span>
              </div>
              <div className={`w-14 shrink-0 text-right text-xs tabular-nums ${improved ? 'text-success' : 'text-danger'}`}>
                {delta > 0 ? '+' : ''}{fmt(delta)}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
