'use client'

import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
  Tooltip,
  Legend,
} from 'recharts'

export type RadarPoint = {
  axis: string
  a: number | null
  b: number | null
  // Rohwerte für den Tooltip (z.B. "2.05 s")
  aRaw?: string
  bRaw?: string
}

export function ProfileRadar({
  data,
  nameA,
  nameB,
  height = 320,
  max = 100,
}: {
  data: RadarPoint[]
  nameA: string
  nameB: string
  height?: number
  max?: number
}) {
  if (data.length < 3) {
    return (
      <p className="text-sm text-ink-secondary py-2">
        Zu wenige Kennzahlen mit Werten für ein Netzdiagramm (mindestens 3 nötig).
      </p>
    )
  }

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer>
        <RadarChart data={data} outerRadius="72%">
          <PolarGrid stroke="#8A847B" strokeOpacity={0.35} />
          <PolarAngleAxis dataKey="axis" tick={{ fill: '#8A847B', fontSize: 11 }} />
          <PolarRadiusAxis domain={[0, max]} tick={{ fill: '#8A847B', fontSize: 10 }} tickCount={5} axisLine={false} />
          <Tooltip
            contentStyle={{ fontSize: 12, background: 'rgb(var(--c-bg-elevated))', border: '1px solid rgb(var(--c-border))', color: 'rgb(var(--c-ink-primary))', borderRadius: 6 }}
            formatter={(value: any, name: string, entry: any) => {
              const raw = name === nameA ? entry?.payload?.aRaw : entry?.payload?.bRaw
              return [raw ? `${value} (${raw})` : value, name]
            }}
          />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Radar name={nameA} dataKey="a" stroke="#378ADD" fill="#378ADD" fillOpacity={0.22} strokeWidth={2} />
          <Radar name={nameB} dataKey="b" stroke="#8A847B" fill="#8A847B" fillOpacity={0.1} strokeWidth={2} strokeDasharray="5 4" />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  )
}
