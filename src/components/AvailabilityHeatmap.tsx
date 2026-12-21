'use client'

import { useState } from 'react'

export type HeatDay = { key: string; dom: number; count: number; names: string[]; isToday: boolean; label: string }
export type HeatWeek = { label: string; days: HeatDay[] }

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

function cellClass(n: number): string {
  if (n >= 3) return 'bg-danger-bg text-danger-text font-bold ring-1 ring-danger-text/40'
  if (n === 2) return 'bg-warn-bg text-warn-text font-semibold ring-1 ring-warn-text/30'
  if (n === 1) return 'bg-success-bg text-success-text font-medium'
  return 'bg-bg-secondary text-ink-tertiary'
}

export function AvailabilityHeatmap({ weeks }: { weeks: HeatWeek[] }) {
  const [tip, setTip] = useState<{ x: number; y: number; day: HeatDay } | null>(null)

  return (
    <>
      <div className="overflow-x-auto">
        <div className="min-w-[560px]">
          <div className="grid grid-cols-[64px_repeat(7,1fr)] gap-1 mb-1">
            <div />
            {WEEKDAYS.map((w) => (
              <div key={w} className="text-center text-[11px] text-ink-tertiary">{w}</div>
            ))}
          </div>
          {weeks.map((week, wi) => (
            <div key={wi} className="grid grid-cols-[64px_repeat(7,1fr)] gap-1 mb-1">
              <div className="flex items-center text-[11px] text-ink-tertiary">{week.label}</div>
              {week.days.map((d) => (
                <div
                  key={d.key}
                  onMouseEnter={(e) => d.count > 0 && setTip({ x: e.clientX, y: e.clientY, day: d })}
                  onMouseMove={(e) => d.count > 0 && setTip({ x: e.clientX, y: e.clientY, day: d })}
                  onMouseLeave={() => setTip(null)}
                  className={`relative h-9 rounded flex items-center justify-center text-xs ${cellClass(d.count)} ${d.isToday ? 'ring-2 ring-accent' : ''} ${d.count > 0 ? 'cursor-help' : ''}`}
                >
                  <span className="absolute top-0.5 left-1 text-[9px] opacity-60">{d.dom}</span>
                  {d.count > 0 && <span>{d.count}</span>}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      {tip && (
        <div
          className="fixed z-50 pointer-events-none rounded-md border border-border-tertiary bg-bg-primary shadow-lg px-3 py-2 text-xs max-w-xs"
          style={{ left: Math.min(tip.x + 12, (typeof window !== 'undefined' ? window.innerWidth : 9999) - 260), top: tip.y + 14 }}
        >
          <div className="font-medium mb-1">{tip.day.label} · {tip.day.count} abwesend</div>
          <ul className="space-y-0.5">
            {tip.day.names.map((n, i) => <li key={i} className="text-ink-secondary">{n}</li>)}
          </ul>
        </div>
      )}
    </>
  )
}
