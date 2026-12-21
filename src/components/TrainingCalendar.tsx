'use client'

import { useState } from 'react'
import type { SUnit } from '@/components/TrainingUnits'

export type SKeyDate = { dateISO: string; label: string; type: string }

const MONTHS = [
  'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember',
]
const WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

export function TrainingCalendar({
  units,
  keyDates,
  onEdit,
  onNew,
}: {
  units: SUnit[]
  keyDates: SKeyDate[]
  onEdit: (u: SUnit) => void
  onNew: (dateISO: string) => void
}) {
  const first =
    units[0]?.dateISO ?? keyDates[0]?.dateISO ?? new Date().toISOString().slice(0, 10)
  const [cur, setCur] = useState(() => {
    const d = new Date(first)
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() }
  })

  const unitsByDay = new Map<string, SUnit[]>()
  for (const u of units) {
    if (!unitsByDay.has(u.dateISO)) unitsByDay.set(u.dateISO, [])
    unitsByDay.get(u.dateISO)!.push(u)
  }
  const kdByDay = new Map<string, SKeyDate[]>()
  for (const k of keyDates) {
    if (!kdByDay.has(k.dateISO)) kdByDay.set(k.dateISO, [])
    kdByDay.get(k.dateISO)!.push(k)
  }

  const firstOfMonth = new Date(Date.UTC(cur.y, cur.m, 1))
  const startWd = (firstOfMonth.getUTCDay() + 6) % 7 // Mo=0
  const daysInMonth = new Date(Date.UTC(cur.y, cur.m + 1, 0)).getUTCDate()
  const cells: (number | null)[] = []
  for (let i = 0; i < startWd; i++) cells.push(null)
  for (let d = 1; d <= daysInMonth; d++) cells.push(d)
  while (cells.length % 7 !== 0) cells.push(null)

  function shift(delta: number) {
    setCur((c) => {
      const m = c.m + delta
      return { y: c.y + Math.floor(m / 12), m: ((m % 12) + 12) % 12 }
    })
  }
  const iso = (d: number) =>
    `${cur.y}-${String(cur.m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <button className="btn text-xs" onClick={() => shift(-1)}>‹ Monat</button>
        <div className="font-medium">{MONTHS[cur.m]} {cur.y}</div>
        <button className="btn text-xs" onClick={() => shift(1)}>Monat ›</button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-[11px] text-ink-secondary mb-1">
        {WD.map((w) => <div key={w} className="px-1">{w}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((d, i) => {
          if (d == null) return <div key={i} className="min-h-[84px] rounded bg-bg-secondary/30" />
          const day = iso(d)
          const us = unitsByDay.get(day) ?? []
          const ks = kdByDay.get(day) ?? []
          return (
            <div key={i} className="min-h-[84px] rounded border border-border-tertiary p-1 flex flex-col">
              <button
                className="text-[11px] text-ink-secondary hover:text-accent text-left"
                title="Einheit an diesem Tag anlegen"
                onClick={() => onNew(day)}
              >
                {d}
              </button>
              <div className="flex-1 space-y-0.5 mt-0.5 overflow-hidden">
                {ks.map((k, j) => (
                  <div key={`k${j}`} className="text-[10px] px-1 rounded bg-accent-bg text-accent truncate" title={k.label}>
                    ★ {k.label}
                  </div>
                ))}
                {us.map((u) => (
                  <button
                    key={u.id}
                    onClick={() => onEdit(u)}
                    className="block w-full text-left text-[10px] px-1 rounded bg-bg-secondary hover:bg-bg-primary truncate"
                    title={`${u.focus}${u.content ? ' — ' + u.content : ''}`}
                  >
                    {u.focus || 'Einheit'}{u.load != null ? ` (${u.load})` : ''}
                    {u.na != null && u.na > 0 ? ` · ⚠${u.na}` : ''}
                  </button>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
