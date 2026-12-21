'use client'

import { useMemo, useState } from 'react'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { DEV_METRICS, type Point } from '@/lib/development'

const GROUPS: ('Skill' | 'Charakter' | 'Athletik')[] = ['Skill', 'Charakter', 'Athletik']

export function PlayerDevelopmentChart({ series }: { series: Record<string, Point[]> }) {
  const withData = DEV_METRICS.filter((m) => (series[m.key]?.length ?? 0) > 0)
  const [key, setKey] = useState(withData[0]?.key ?? DEV_METRICS[0].key)

  const metric = DEV_METRICS.find((m) => m.key === key)!
  const data = useMemo(() => {
    return (series[key] ?? []).map((p) => ({
      date: new Date(p.date).toLocaleDateString('de-DE', { month: 'short', year: '2-digit' }),
      value: p.value,
    }))
  }, [series, key])

  return (
    <div>
      <select
        className="select max-w-xs mb-3"
        value={key}
        onChange={(e) => setKey(e.target.value)}
      >
        {GROUPS.map((g) => (
          <optgroup key={g} label={g}>
            {DEV_METRICS.filter((m) => m.group === g).map((m) => {
              const n = series[m.key]?.length ?? 0
              return (
                <option key={m.key} value={m.key}>
                  {m.label}{n ? ` (${n})` : ' — keine Daten'}
                </option>
              )
            })}
          </optgroup>
        ))}
      </select>

      {data.length === 0 ? (
        <p className="text-sm text-ink-secondary">Noch keine Daten für „{metric.label}".</p>
      ) : (
        <div style={{ width: '100%', height: 220 }}>
          <ResponsiveContainer>
            <LineChart data={data} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
              <XAxis dataKey="date" stroke="#A39D93" fontSize={11} />
              <YAxis stroke="#A39D93" fontSize={11} domain={['auto', 'auto']} />
              <Tooltip contentStyle={{ fontSize: 12, background: 'rgb(var(--c-bg-elevated))', border: '1px solid rgb(var(--c-border))', color: 'rgb(var(--c-ink-primary))', borderRadius: 6 }} />
              <Line
                type="monotone"
                dataKey="value"
                name={metric.label + (metric.unit ?? '')}
                stroke="#3E7FC4"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
            </LineChart>
          </ResponsiveContainer>
          <p className="text-[11px] text-ink-tertiary mt-1">
            {metric.label}
            {metric.unit ? ` (${metric.unit})` : ''} ·{' '}
            {metric.better === 'lower' ? 'niedriger = besser' : 'höher = besser'} ·{' '}
            {data.length} Messpunkte
          </p>
        </div>
      )}
    </div>
  )
}
