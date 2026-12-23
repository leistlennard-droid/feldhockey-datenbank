'use client'

import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

const tip = { fontSize: 12, background: 'rgb(var(--c-bg-elevated))', border: '1px solid rgb(var(--c-border))', color: 'rgb(var(--c-ink-primary))', borderRadius: 6 }
const axis = { stroke: 'rgb(var(--c-ink-tertiary))', fontSize: 11, tickLine: false, axisLine: false } as const
const fmt = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 1 })

export function SurveyCharts({ wellness, weeks }: { wellness: { label: string; score: number }[]; weeks: { label: string; load: number }[] }) {
  return (
    <div className="grid md:grid-cols-2 gap-5">
      <figure>
        <figcaption className="text-xs font-medium mb-2">Befinden gesamt (1 bis 5, 5 = gut)</figcaption>
        {wellness.length === 0 ? (
          <p className="text-sm text-ink-secondary">Noch keine Antworten.</p>
        ) : (
          <div className="h-44">
            <ResponsiveContainer>
              <LineChart data={wellness} margin={{ top: 5, right: 8, left: -28, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="rgb(var(--c-border))" />
                <XAxis dataKey="label" {...axis} minTickGap={24} />
                <YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} {...axis} />
                <Tooltip contentStyle={tip} formatter={(v: number) => [fmt(v), 'Befinden']} />
                <Line type="linear" dataKey="score" stroke="rgb(var(--c-area-leistung))" strokeWidth={2} dot={{ r: 2.5 }} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </figure>
      <figure>
        <figcaption className="text-xs font-medium mb-2">Belastung je Woche (Anstrengung × Minuten)</figcaption>
        {weeks.every((w) => w.load === 0) ? (
          <p className="text-sm text-ink-secondary">Noch keine Antworten mit Dauer.</p>
        ) : (
          <div className="h-44">
            <ResponsiveContainer>
              <BarChart data={weeks} margin={{ top: 5, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="rgb(var(--c-border))" />
                <XAxis dataKey="label" {...axis} minTickGap={8} />
                <YAxis {...axis} />
                <Tooltip contentStyle={tip} cursor={{ fill: 'rgb(var(--c-bg-secondary))' }} formatter={(v: number) => [fmt(v), 'Belastung']} labelFormatter={(l) => `Woche ab ${l}`} />
                <Bar dataKey="load" fill="rgb(var(--c-area-training))" radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </figure>
    </div>
  )
}
