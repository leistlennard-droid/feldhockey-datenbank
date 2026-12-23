// Fragebögen der Spieler: Skalen, Fristen und Auswertung ohne Datenbankzugriff
// (auch in Client-Komponenten nutzbar). Datenzugriff: lib/surveyData.ts.

export const CONSENT_VERSION = 1

// Standardskalen zum Befinden, 1–5, 5 = gut. Wortlaut und Reihenfolge der Fragen je
// Mannschaft: lib/surveyQuestions.ts. Nicht gestellte Fragen sind null.
export const WELLNESS_ITEMS = [
  { key: 'sleep', label: 'Schlaf' },
  { key: 'fatigue', label: 'Frische' },
  { key: 'soreness', label: 'Muskeln' },
  { key: 'stress', label: 'Stress' },
  { key: 'mood', label: 'Stimmung' },
] as const
export type WellnessKey = (typeof WELLNESS_ITEMS)[number]['key']
export type WellnessValues = Record<WellnessKey, number | null>

export const RPE_LABELS = [
  'gar nicht anstrengend', 'sehr leicht', 'leicht', 'mäßig', 'etwas anstrengend', 'anstrengend',
  'ziemlich anstrengend', 'sehr anstrengend', 'sehr, sehr anstrengend', 'fast maximal', 'maximal',
]

export const WEEKDAY_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

export type TrainingTime = { id: string; weekday: number; start: string; end: string }

// ---------- Datum (Kalendertage in deutscher Zeit, gespeichert als UTC-Mitternacht) ----------
export function berlinNow(now = new Date()): { day: string; time: string } {
  const s = now.toLocaleString('sv-SE', { timeZone: 'Europe/Berlin' })
  return { day: s.slice(0, 10), time: s.slice(11, 16) }
}
export const dayToDate = (day: string) => new Date(`${day}T00:00:00.000Z`)
export const dateToDay = (d: Date) => d.toISOString().slice(0, 10)
export const addDays = (day: string, n: number) => dateToDay(new Date(dayToDate(day).getTime() + n * 86_400_000))
export const isoWeekday = (day: string) => ((dayToDate(day).getUTCDay() + 6) % 7) + 1
export const dayLabel = (day: string) =>
  dayToDate(day).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: 'UTC' })

export function ageOn(birthDate: Date, day: string): number {
  const b = dateToDay(birthDate)
  return Number(day.slice(0, 4)) - Number(b.slice(0, 4)) - (day.slice(5) < b.slice(5) ? 1 : 0)
}

// ---------- Fristen ----------
export const WELLNESS_UNTIL = '18:00' // am selben Tag
export const SESSION_UNTIL = '12:00' // am nächsten Tag

export const wellnessOpen = (time: string) => time < WELLNESS_UNTIL

// Offen ab Trainingsende (ohne Uhrzeit: ab Tagesbeginn) bis 12 Uhr am Folgetag
export function sessionOpen(s: { day: string; endTime: string | null }, now: { day: string; time: string }): boolean {
  if (now.day === s.day) return !s.endTime || now.time >= s.endTime
  return now.day === addDays(s.day, 1) && now.time < SESSION_UNTIL
}

export function minutesBetween(start: string | null, end: string | null): number | null {
  if (!start || !end) return null
  const m = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
  const d = m(end) - m(start)
  return d > 0 ? d : null
}

// ---------- Auswertung ----------
// Schnitt der beantworteten Standardskalen (null = keine beantwortet)
export function wellnessScore(w: WellnessValues, keys: readonly WellnessKey[] = WELLNESS_ITEMS.map((i) => i.key)): number | null {
  const v = keys.map((k) => w[k]).filter((x): x is number => x != null)
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null
}

export const loadOf = (f: { rpe: number | null; minutes: number | null }): number | null =>
  f.rpe != null && f.minutes != null ? f.rpe * f.minutes : null

const MIN_HISTORY = 10

// Hinweise zu einem Eintrag: Einzelwert 1 oder deutlich unter dem eigenen Durchschnitt
// (mind. 10 frühere Einträge; mehr als 1,5 Standardabweichungen und mind. 0,5 Punkte darunter).
// Verglichen wird nur mit Einträgen, in denen dieselben Fragen beantwortet sind.
export function wellnessAlerts(entry: WellnessValues, earlier: WellnessValues[]): string[] {
  const out: string[] = WELLNESS_ITEMS.filter((i) => entry[i.key] === 1).map((i) => `${i.label} 1 von 5`)
  const keys = WELLNESS_ITEMS.map((i) => i.key).filter((k) => entry[k] != null)
  const now = wellnessScore(entry, keys)
  const scores = earlier.filter((e) => keys.every((k) => e[k] != null)).map((e) => wellnessScore(e, keys)!)
  if (now != null && scores.length >= MIN_HISTORY) {
    const mean = scores.reduce((a, b) => a + b, 0) / scores.length
    const sd = Math.sqrt(scores.reduce((a, b) => a + (b - mean) ** 2, 0) / scores.length)
    if (mean - now >= Math.max(0.5, 1.5 * sd)) {
      out.push(`Gesamt ${fmt1(now)}, sonst im Schnitt ${fmt1(mean)}`)
    }
  }
  return out
}

export const fmt1 = (n: number) => n.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

// ---------- Teilnahme ----------
export type Participation = 'NO_LINK' | 'LOCKED' | 'WAITING' | 'GUARDIAN' | 'DECLINED' | 'ACTIVE'

export function participation(
  p: { birthDate: Date },
  a: { locked: boolean; consentAt: Date | null; declinedAt: Date | null; guardianConsentAt: Date | null; consentVersion: number | null } | null | undefined,
  today: string,
): Participation {
  if (!a) return 'NO_LINK'
  if (a.declinedAt) return 'DECLINED'
  if (a.locked) return 'LOCKED'
  if (!a.consentAt || a.consentVersion !== CONSENT_VERSION) return 'WAITING'
  if (ageOn(p.birthDate, today) < 18 && !a.guardianConsentAt) return 'GUARDIAN'
  return 'ACTIVE'
}

export const PARTICIPATION_LABEL: Record<Participation, string> = {
  NO_LINK: 'noch kein Link',
  LOCKED: 'Link gesperrt',
  WAITING: 'Einwilligung offen',
  GUARDIAN: 'Elternformular fehlt',
  DECLINED: 'nimmt nicht teil',
  ACTIVE: 'nimmt teil',
}
