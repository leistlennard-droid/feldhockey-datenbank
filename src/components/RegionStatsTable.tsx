'use client'

import { useState } from 'react'

export type RegionDetail = { player: string; label: string; period: string }
export type RegionStatRow = { region: string; count: number; days: number; details: RegionDetail[] }

export function RegionStatsTable({ rows }: { rows: RegionStatRow[] }) {
  const [tip, setTip] = useState<{ x: number; y: number; row: RegionStatRow } | null>(null)

  return (
    <>
      <table className="table-list">
        <thead>
          <tr><th>Region</th><th className="text-right">Fälle</th><th className="text-right">Ausfalltage</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.region}
              className="cursor-help hover:bg-bg-secondary"
              onMouseEnter={(e) => setTip({ x: e.clientX, y: e.clientY, row: r })}
              onMouseMove={(e) => setTip({ x: e.clientX, y: e.clientY, row: r })}
              onMouseLeave={() => setTip(null)}
            >
              <td className="font-medium">
                📍 {r.region}
                {r.count > 1 && <span className="pill pill-warn text-[10px] ml-2">Wiederauftreten</span>}
              </td>
              <td className="text-right">{r.count}</td>
              <td className="text-right text-ink-secondary">{r.days}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {tip && (
        <div
          className="fixed z-50 pointer-events-none rounded-md border border-border-tertiary bg-bg-primary shadow-lg px-3 py-2 text-xs max-w-sm"
          style={{ left: Math.min(tip.x + 12, (typeof window !== 'undefined' ? window.innerWidth : 9999) - 320), top: tip.y + 14 }}
        >
          <div className="font-medium mb-1">📍 {tip.row.region} · {tip.row.count} {tip.row.count === 1 ? 'Fall' : 'Fälle'}</div>
          <ul className="space-y-1">
            {tip.row.details.map((d, i) => (
              <li key={i} className="flex justify-between gap-3">
                <span className="text-ink-primary">{d.player} — <span className="text-ink-secondary">{d.label}</span></span>
                <span className="text-ink-tertiary whitespace-nowrap">{d.period}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  )
}
