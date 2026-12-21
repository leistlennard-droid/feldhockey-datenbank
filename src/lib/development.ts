import { SKILL_FIELDS, ATHLETIC_TESTS } from '@/lib/labels'

// Eine Entwicklungs-Kennzahl (Skill / Charakter / Athletik)
export type DevMetric = {
  key: string
  label: string
  group: 'Skill' | 'Charakter' | 'Athletik'
  better: 'higher' | 'lower'
  unit?: string
}

const CHAR_FIELDS: [string, string][] = [
  ['leadership', 'Führungsverhalten'],
  ['coachability', 'Coachability'],
  ['resilience', 'Resilienz'],
  ['teamIntegration', 'Teamintegration'],
  ['workEthic', 'Trainingsfleiß'],
  ['pressureResponse', 'Drucksituation'],
]

export const DEV_METRICS: DevMetric[] = [
  ...SKILL_FIELDS.map(([k, l]) => ({ key: `skl_${k}`, label: l, group: 'Skill' as const, better: 'higher' as const })),
  { key: 'skl_overall', label: 'Gesamteindruck', group: 'Skill', better: 'higher', unit: '/100' },
  ...CHAR_FIELDS.map(([k, l]) => ({ key: `chr_${k}`, label: l, group: 'Charakter' as const, better: 'higher' as const })),
  ...ATHLETIC_TESTS.map((t) => ({
    key: `ath_${t.type}`,
    label: t.label,
    group: 'Athletik' as const,
    better: t.better,
    unit: t.unit,
  })),
]

export type Point = { date: string; value: number }

type PlayerLike = {
  skillAssessments: { date: Date; [k: string]: any }[]
  characterRatings: { ratedAt: Date; [k: string]: any }[]
  athleticTests: { testedAt: Date; testType: string; value: number }[]
}

function iso(d: Date): string {
  return d.toISOString().slice(0, 10)
}

// Liefert je Metrik-Key eine nach Datum aufsteigend sortierte Punktreihe.
export function buildPlayerSeries(p: PlayerLike): Record<string, Point[]> {
  const out: Record<string, Point[]> = {}
  const push = (key: string, date: Date, value: unknown) => {
    if (value == null || Number.isNaN(Number(value))) return
    ;(out[key] ??= []).push({ date: iso(date), value: Number(value) })
  }

  for (const a of p.skillAssessments) {
    for (const [k] of SKILL_FIELDS) push(`skl_${k}`, a.date, a[k])
    push('skl_overall', a.date, a.overall)
  }
  for (const c of p.characterRatings) {
    for (const [k] of CHAR_FIELDS) push(`chr_${k}`, c.ratedAt, c[k])
  }
  for (const t of p.athleticTests) {
    push(`ath_${t.testType}`, t.testedAt, t.value)
  }

  for (const key of Object.keys(out)) {
    out[key].sort((x, y) => x.date.localeCompare(y.date))
  }
  return out
}

// Letzter Wert ≤ Stichtag (oder global letzter, wenn kein Stichtag).
export function valueAt(points: Point[] | undefined, onOrBefore?: string): number | null {
  if (!points || points.length === 0) return null
  const filtered = onOrBefore ? points.filter((p) => p.date <= onOrBefore) : points
  if (filtered.length === 0) return null
  return filtered[filtered.length - 1].value
}
