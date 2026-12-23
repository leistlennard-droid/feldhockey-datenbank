// Fragen der beiden Fragebögen je Mannschaft (Team.surveyQuestions, null = Standard).
// Ohne Datenbankzugriff, auch in Client-Komponenten nutzbar.
import { z } from 'zod'

export type SurveyForm = 'wellness' | 'session'
// 'rpe' und 'pain' haben eine feste Darstellung und gibt es nur als Standardfrage
export type QuestionKind = 'scale' | 'yesno' | 'number' | 'text' | 'rpe' | 'pain'

export type Question = {
  id: string // Standard: Spaltenname in der Datenbank, eigene Fragen: „c…“
  kind: QuestionKind
  text: string
  textGame?: string // andere Formulierung nach Spielen
  low?: string // Beschriftung der 1 (schlecht)
  high?: string // Beschriftung der 5 (gut)
  required: boolean
  on: boolean
  medicalOnly?: boolean // eigene Frage: Antwort sehen nur Physio und Admins
}
export type SurveyQuestions = Record<SurveyForm, Question[]>

const std = (id: string, kind: QuestionKind, text: string, more: Partial<Question> = {}): Question => ({
  id, kind, text, required: true, on: true, ...more,
})

export const STANDARD_QUESTIONS: SurveyQuestions = {
  wellness: [
    std('sleep', 'scale', 'Wie hast du geschlafen?', { low: 'sehr schlecht', high: 'sehr gut' }),
    std('fatigue', 'scale', 'Wie fit fühlst du dich?', { low: 'völlig müde', high: 'topfit' }),
    std('soreness', 'scale', 'Wie fühlen sich deine Muskeln an?', { low: 'starker Muskelkater', high: 'ganz locker' }),
    std('stress', 'scale', 'Wie gestresst bist du?', { low: 'sehr gestresst', high: 'ganz entspannt' }),
    std('mood', 'scale', 'Wie ist deine Stimmung?', { low: 'sehr schlecht', high: 'sehr gut' }),
    std('sleepHours', 'number', 'Wie viele Stunden hast du geschlafen?', { required: false }),
    std('pain', 'pain', 'Hast du Schmerzen?', { required: false }),
  ],
  session: [
    std('rpe', 'rpe', 'Wie anstrengend war das Training insgesamt?', { textGame: 'Wie anstrengend war das Spiel insgesamt?' }),
    std('quality', 'scale', 'Wie gut war das Training?', { textGame: 'Wie gut war das Spiel der Mannschaft?', low: 'schlecht', high: 'sehr gut' }),
    std('performance', 'scale', 'Wie zufrieden bist du mit deiner Leistung?', { low: 'gar nicht', high: 'sehr' }),
    std('minutes', 'number', 'Wie viele Minuten habt ihr trainiert?', { textGame: 'Wie viele Minuten hast du gespielt?', required: false }),
    std('comment', 'text', 'Möchtest du noch etwas sagen?', { required: false }),
  ],
}

// Kurzname der Standardfragen in den Auswertungen (bleibt auch nach dem Umformulieren)
export const STANDARD_LABEL: Record<string, string> = {
  sleep: 'Schlaf', fatigue: 'Frische', soreness: 'Muskeln', stress: 'Stress', mood: 'Stimmung', sleepHours: 'Schlafstunden',
  pain: 'Schmerzen', rpe: 'Anstrengung', quality: 'Qualität', performance: 'Eigene Leistung', minutes: 'Minuten', comment: 'Kommentar',
}
export const KIND_LABEL: Record<QuestionKind, string> = {
  scale: 'Skala 1 bis 5', yesno: 'Ja / Nein', number: 'Zahl', text: 'Freitext', rpe: 'Skala 0 bis 10', pain: 'Ja / Nein mit Angaben',
}
export const CUSTOM_KINDS = ['scale', 'yesno', 'number', 'text'] as const
export const MAX_QUESTIONS = 15

const standardOf = (form: SurveyForm, id: string) => STANDARD_QUESTIONS[form].find((q) => q.id === id)
export const isCustom = (q: { id: string }) => q.id.startsWith('c-')
export const newQuestionId = () => `c-${Math.random().toString(36).slice(2, 10).padEnd(8, '0')}`

export const questionText = (q: Question, game: boolean) => (game && q.textGame) || q.text

// ---------- Speichern ----------
const label = z.string().trim().max(40).optional().transform((v) => v || undefined)
const QuestionSchema = z.object({
  id: z.string().max(20),
  kind: z.enum(['scale', 'yesno', 'number', 'text', 'rpe', 'pain']),
  text: z.string().trim().min(3, 'Bitte jede Frage ausformulieren.').max(200, 'Eine Frage darf höchstens 200 Zeichen haben.'),
  textGame: z.string().trim().max(200).optional().transform((v) => v || undefined),
  low: label,
  high: label,
  required: z.boolean(),
  on: z.boolean(),
  medicalOnly: z.boolean().optional(),
})

const formSchema = (form: SurveyForm) =>
  z.array(QuestionSchema).superRefine((list, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: z.ZodIssueCode.custom, message })
    if (new Set(list.map((q) => q.id)).size !== list.length) fail('Eine Frage ist doppelt.')
    if (STANDARD_QUESTIONS[form].some((s) => !list.some((q) => q.id === s.id))) fail('Eine Standardfrage fehlt. Bitte lade die Seite neu.')
    if (list.some((q) => (isCustom(q) ? !/^c-[a-z0-9]{8}$/.test(q.id) || q.kind === 'rpe' || q.kind === 'pain' : !standardOf(form, q.id)))) {
      fail('Unbekannte Frage.')
    }
    if (list.filter((q) => q.on).length === 0) fail('Mindestens eine Frage muss an sein. Den ganzen Fragebogen schaltest du unter „Einstellungen“ aus.')
    if (list.length > MAX_QUESTIONS) fail(`Höchstens ${MAX_QUESTIONS} Fragen je Fragebogen.`)
  }).transform((list) => list.map((q) => clean(form, q)))

// Feste Eigenschaften der Standardfragen lassen sich nicht ändern
function clean(form: SurveyForm, q: Question): Question {
  const s = standardOf(form, q.id)
  const kind = s?.kind ?? q.kind
  return {
    id: q.id, kind, text: q.text,
    ...(form === 'session' && q.textGame ? { textGame: q.textGame } : {}),
    ...(kind === 'scale' ? { low: q.low, high: q.high } : {}),
    required: kind === 'pain' ? false : q.required,
    on: q.on,
    ...(!s && q.medicalOnly ? { medicalOnly: true } : {}),
  }
}

export const SurveyQuestionsSchema = z.object({ wellness: formSchema('wellness'), session: formSchema('session') })

export function readQuestions(raw: unknown): SurveyQuestions {
  const parsed = SurveyQuestionsSchema.safeParse(raw)
  return parsed.success ? parsed.data : STANDARD_QUESTIONS
}

// ---------- Zustimmung ----------
// Die Einwilligung deckt die Standardfragen ab. Eigene und umformulierte Fragen brauchen
// eine eigene Zustimmung; ändert sich der Wortlaut oder wer mitliest, wird neu gefragt.
export function questionKey(form: SurveyForm, q: Question): string | null {
  const s = standardOf(form, q.id)
  const same = (a?: string, b?: string) => (a ?? '') === (b ?? '')
  if (s && same(s.text, q.text) && same(s.textGame, q.textGame) && same(s.low, q.low) && same(s.high, q.high)) return null
  return JSON.stringify([q.id, q.text, q.textGame ?? '', q.low ?? '', q.high ?? '', q.medicalOnly ? 1 : 0])
}

export type NewQuestion = { key: string; text: string; medicalOnly: boolean }

// Alle Fragen der Mannschaften, die eine eigene Zustimmung brauchen
export function questionsToAgree(teams: { surveyQuestions: unknown; archived: boolean }[]): NewQuestion[] {
  const out = new Map<string, NewQuestion>()
  for (const t of teams.filter((x) => !x.archived)) {
    const all = readQuestions(t.surveyQuestions)
    for (const form of ['wellness', 'session'] as const) {
      for (const q of all[form].filter((x) => x.on)) {
        const key = questionKey(form, q)
        const text = q.textGame ? `${q.text} / ${q.textGame}` : q.text
        if (key) out.set(key, { key, text, medicalOnly: !!q.medicalOnly })
      }
    }
  }
  return Array.from(out.values())
}

type Agreement = { agreedQuestions: string[]; guardianQuestions: string[] }

// Was dieser Spieler wirklich gefragt wird: ohne Zustimmung entfallen eigene Fragen,
// umformulierte Standardfragen erscheinen im ursprünglichen Wortlaut.
export function questionsFor(raw: unknown, form: SurveyForm, a: Agreement, minor: boolean): Question[] {
  return readQuestions(raw)[form].filter((q) => q.on).flatMap((q) => {
    const key = questionKey(form, q)
    if (!key || (a.agreedQuestions.includes(key) && (!minor || a.guardianQuestions.includes(key)))) return [q]
    const s = standardOf(form, q.id)
    return s ? [{ ...s, required: q.required }] : []
  })
}

// ---------- Antworten ----------
// Eigene Fragen werden mit dem Wortlaut gespeichert, damit alte Antworten verständlich bleiben.
export type ExtraAnswer = { id: string; kind: QuestionKind; text: string; value: number | boolean | string; medicalOnly?: boolean }

export const readExtra = (raw: unknown): ExtraAnswer[] => (Array.isArray(raw) ? (raw as ExtraAnswer[]) : [])

export function extraValue(a: ExtraAnswer): string {
  if (a.kind === 'scale') return `${a.value} von 5`
  if (a.kind === 'yesno') return a.value ? 'Ja' : 'Nein'
  return typeof a.value === 'number' ? a.value.toLocaleString('de-DE') : `„${a.value}“`
}

export type AnswerValue = number | boolean | string | null

const LIMITS: Record<string, { max: number; int?: boolean }> = { sleepHours: { max: 16 }, minutes: { max: 300, int: true } }

// Prüft eine einzelne Antwort; liefert den bereinigten Wert oder einen Fehlertext
export function checkAnswer(q: Question, v: unknown): { value: AnswerValue } | { error: string } {
  const bad = (hint: string) => ({ error: `Bitte prüfe deine Antwort auf „${q.text}“ ${hint}` })
  if (v === undefined || v === null || (typeof v === 'string' && !v.trim())) return { value: null }
  switch (q.kind) {
    case 'scale':
    case 'rpe': {
      const [min, max] = q.kind === 'rpe' ? [0, 10] : [1, 5]
      return Number.isInteger(v) && (v as number) >= min && (v as number) <= max ? { value: v as number } : bad(`(${min} bis ${max}).`)
    }
    case 'yesno':
      return typeof v === 'boolean' ? { value: v } : bad('(Ja oder Nein).')
    case 'number': {
      const { max, int } = LIMITS[q.id] ?? { max: 10_000 }
      return typeof v === 'number' && v >= 0 && v <= max && (!int || Number.isInteger(v))
        ? { value: v }
        : bad(`(${int ? 'ganze ' : ''}Zahl von 0 bis ${max.toLocaleString('de-DE')}).`)
    }
    default: {
      const n = q.id === 'comment' ? 1000 : 500
      return typeof v === 'string' && v.trim().length <= n ? { value: v.trim() } : bad(`(höchstens ${n} Zeichen).`)
    }
  }
}
