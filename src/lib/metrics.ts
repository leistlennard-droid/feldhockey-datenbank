// Kennzahlen-Helfer: Median, Perzentil-Rang, Trend, Ausfalltage.

export function median(values: number[]): number | null {
  const v = values.filter((x) => x != null).sort((a, b) => a - b)
  if (v.length === 0) return null
  const mid = Math.floor(v.length / 2)
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2
}

// Perzentil-Rang 0–100: Anteil des Teams, der schlechter oder gleich ist.
// `better` legt fest, welche Richtung "gut" ist.
export function percentileRank(
  value: number,
  all: number[],
  better: 'lower' | 'higher',
): number {
  const v = all.filter((x) => x != null)
  if (v.length <= 1) return 50
  const worseOrEqual = v.filter((x) =>
    better === 'higher' ? x <= value : x >= value,
  ).length
  return Math.round((worseOrEqual / v.length) * 100)
}

export type Trend = 'up' | 'down' | 'flat' | null

// 'up' = Verbesserung (grün), 'down' = Verschlechterung (rot).
export function trendDirection(
  current: number | null | undefined,
  previous: number | null | undefined,
  better: 'lower' | 'higher',
): Trend {
  if (current == null || previous == null) return null
  if (current === previous) return 'flat'
  const improved = better === 'higher' ? current > previous : current < previous
  return improved ? 'up' : 'down'
}

export function trendArrow(t: Trend): string {
  return t === 'up' ? '▲' : t === 'down' ? '▼' : t === 'flat' ? '→' : ''
}

export function trendClass(t: Trend): string {
  return t === 'up' ? 'text-success' : t === 'down' ? 'text-danger' : 'text-ink-tertiary'
}

// Lage zum Team-Median.
export function vsMedian(
  value: number | null,
  med: number | null,
  better: 'lower' | 'higher',
): 'good' | 'bad' | 'mid' | null {
  if (value == null || med == null) return null
  if (value === med) return 'mid'
  const isGood = better === 'higher' ? value > med : value < med
  return isGood ? 'good' : 'bad'
}

export function vsMedianClass(s: 'good' | 'bad' | 'mid' | null): string {
  return s === 'good' ? 'text-success font-medium' : s === 'bad' ? 'text-danger' : ''
}

// Ausfalltage einer Absence: bis actualReturn, sonst bis heute (laufend).
export function absenceDays(
  startDate: Date | string,
  actualReturn: Date | string | null | undefined,
): number {
  const start = new Date(startDate)
  start.setHours(0, 0, 0, 0)
  const end = actualReturn ? new Date(actualReturn) : new Date()
  end.setHours(0, 0, 0, 0)
  return Math.max(0, Math.round((end.getTime() - start.getTime()) / 86_400_000))
}
