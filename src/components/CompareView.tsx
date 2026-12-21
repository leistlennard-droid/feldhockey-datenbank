'use client'

import { useMemo, useState } from 'react'
import { positionShort, ATHLETIC_TESTS } from '@/lib/labels'
import { percentileRank } from '@/lib/metrics'
import { ProfileRadar, type RadarPoint } from '@/components/ProfileRadar'

type P = {
  id: string
  name: string
  position: string
  tests: Record<string, number | null>
  games: number
  avgRating: number | null
  goals: number
  assists: number
}

type Row = {
  label: string
  better: 'lower' | 'higher'
  get: (p: P) => number | null
}

const ROWS: Row[] = [
  ...ATHLETIC_TESTS.map((t) => ({
    label: `${t.label} (${t.unit})`,
    better: t.better,
    get: (p: P) => p.tests[t.type] ?? null,
  })),
  { label: 'Coach-Score Ø', better: 'higher', get: (p: P) => p.avgRating },
  { label: 'Tore', better: 'higher', get: (p: P) => p.goals },
  { label: 'Assists', better: 'higher', get: (p: P) => p.assists },
  { label: 'Spiele', better: 'higher', get: (p: P) => p.games },
]

const TEAM_ID = '__TEAM_AVG__'

function round2(n: number) {
  return Number(n.toFixed(2))
}

function mean(values: (number | null | undefined)[]): number | null {
  const v = values.filter((x): x is number => x != null)
  if (v.length === 0) return null
  return round2(v.reduce((s, x) => s + x, 0) / v.length)
}

function teamAverage(players: P[]): P {
  const tests: Record<string, number | null> = {}
  for (const t of ATHLETIC_TESTS) {
    tests[t.type] = mean(players.map((p) => p.tests[t.type]))
  }
  return {
    id: TEAM_ID,
    name: 'Team-Durchschnitt (Ø)',
    position: '',
    tests,
    games: mean(players.map((p) => p.games)) ?? 0,
    avgRating: mean(players.map((p) => p.avgRating)),
    goals: mean(players.map((p) => p.goals)) ?? 0,
    assists: mean(players.map((p) => p.assists)) ?? 0,
  }
}

// Achsen fürs Netzdiagramm: Athletik + Coach-Score (Profil-Kennzahlen)
const RADAR_ROWS: { label: string; better: 'lower' | 'higher'; unit?: string; get: (p: P) => number | null }[] = [
  ...ATHLETIC_TESTS.map((t) => ({
    label: t.label,
    better: t.better,
    unit: t.unit,
    get: (p: P) => p.tests[t.type] ?? null,
  })),
  { label: 'Coach-Score', better: 'higher' as const, get: (p: P) => p.avgRating },
]

export function CompareView({ players }: { players: P[] }) {
  const teamAvg = useMemo(() => teamAverage(players), [players])
  const options = useMemo<P[]>(() => [teamAvg, ...players], [teamAvg, players])

  const [a, setA] = useState(players[0]?.id ?? TEAM_ID)
  const [b, setB] = useState(TEAM_ID)
  const A = options.find((p) => p.id === a)
  const B = options.find((p) => p.id === b)

  // Perzentil-Normalisierung: alle Kennzahlen auf 0–100 im Team-Vergleich.
  // Nötig, weil Sekunden/Meter/Scores sonst nicht auf einer Achse vergleichbar sind
  // (und "kleiner ist besser" bei Sprints invertiert werden muss).
  const radarData: RadarPoint[] = useMemo(() => {
    if (!A || !B) return []
    return RADAR_ROWS.flatMap((row) => {
      const all = players.map(row.get).filter((v): v is number => v != null)
      if (all.length === 0) return []
      const va = row.get(A)
      const vb = row.get(B)
      if (va == null && vb == null) return []
      const fmt = (v: number | null) => (v == null ? undefined : `${v}${row.unit ? ' ' + row.unit : ''}`)
      return [{
        axis: row.label,
        a: va != null ? percentileRank(va, all, row.better) : null,
        b: vb != null ? percentileRank(vb, all, row.better) : null,
        aRaw: fmt(va),
        bRaw: fmt(vb),
      }]
    })
  }, [A, B, players])

  function winner(va: number | null, vb: number | null, better: 'lower' | 'higher'): 'a' | 'b' | null {
    if (va == null || vb == null) return null
    if (va === vb) return null
    if (better === 'lower') return va < vb ? 'a' : 'b'
    return va > vb ? 'a' : 'b'
  }

  function label(p: P) {
    return p.id === TEAM_ID ? p.name : `${p.name} (${positionShort(p.position)})`
  }

  if (players.length === 0) {
    return <p className="text-sm text-ink-secondary">Keine Spielerinnen im gewählten Team.</p>
  }

  return (
    <div>
      <div className="card mb-4">
        <div className="flex flex-col md:flex-row gap-3 items-center">
          <select className="select" value={a} onChange={(e) => setA(e.target.value)}>
            {options.map((p) => <option key={p.id} value={p.id}>{label(p)}</option>)}
          </select>
          <span className="text-ink-secondary">vs.</span>
          <select className="select" value={b} onChange={(e) => setB(e.target.value)}>
            {options.map((p) => <option key={p.id} value={p.id}>{label(p)}</option>)}
          </select>
        </div>
        <p className="text-[11px] text-ink-tertiary mt-2">
          „Team-Durchschnitt (Ø)" = Mittelwert über alle Spielerinnen des gewählten Teams
          (nur erfasste Werte).
        </p>
      </div>

      {A && B && radarData.length >= 3 && (
        <div className="card mb-4">
          <h3 className="section-title">Profil-Vergleich</h3>
          <ProfileRadar data={radarData} nameA={A.name} nameB={B.name} />
          <p className="text-[11px] text-ink-tertiary mt-1">
            Alle Kennzahlen als <strong>Perzentil (0–100)</strong> innerhalb des Teams — 100 = beste
            im Team, 50 = Mittelfeld. Bei Sprints/Zeiten ist „schneller" automatisch besser
            gewertet. Rohwerte per Maus über einen Punkt.
          </p>
        </div>
      )}

      {A && B && (
        <div className="card">
          <table className="table-list">
            <thead>
              <tr>
                <th></th>
                <th className="text-right">{A.name}</th>
                <th className="text-right">{B.name}</th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map((row) => {
                const va = row.get(A)
                const vb = row.get(B)
                const w = winner(va, vb, row.better)
                return (
                  <tr key={row.label}>
                    <td>{row.label}</td>
                    <td className={`text-right ${w === 'a' ? 'text-success font-medium' : ''}`}>
                      {va ?? '—'}
                    </td>
                    <td className={`text-right ${w === 'b' ? 'text-success font-medium' : ''}`}>
                      {vb ?? '—'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
