'use client'

import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts'

type Point = { date: Date | string; value: number }

export function PlayerTrendChart({ ratings, ift }: { ratings: Point[]; ift: Point[] }) {
  const map = new Map<string, { date: string; rating?: number; ift?: number }>()
  ratings.forEach((p) => {
    const d = new Date(p.date).toLocaleDateString('de-DE', { month: 'short', year: '2-digit' })
    map.set(d, { ...(map.get(d) ?? { date: d }), rating: p.value })
  })
  ift.forEach((p) => {
    const d = new Date(p.date).toLocaleDateString('de-DE', { month: 'short', year: '2-digit' })
    map.set(d, { ...(map.get(d) ?? { date: d }), ift: p.value })
  })
  const data = Array.from(map.values())

  if (data.length === 0) {
    return <p className="text-sm text-ink-secondary">Noch keine Daten für einen Verlauf.</p>
  }

  return (
    <div style={{ width: '100%', height: 200 }}>
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
          <XAxis dataKey="date" stroke="#A39D93" fontSize={11} />
          <YAxis stroke="#A39D93" fontSize={11} />
          <Tooltip contentStyle={{ fontSize: 12, background: 'rgb(var(--c-bg-elevated))', border: '1px solid rgb(var(--c-border))', color: 'rgb(var(--c-ink-primary))', borderRadius: 6 }} />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Line type="monotone" dataKey="rating" stroke="#3E7FC4" strokeWidth={2} name="Coach-Score" dot={{ r: 3 }} />
          <Line type="monotone" dataKey="ift" stroke="#1D9E75" strokeWidth={2} name="30-15 IFT (km/h)" strokeDasharray="4 3" dot={{ r: 3 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
