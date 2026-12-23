'use client'

import type { ReactNode } from 'react'
import { RPE_LABELS } from '@/lib/survey'
import { checkAnswer, questionText, STANDARD_LABEL, type AnswerValue, type Question } from '@/lib/surveyQuestions'

// Eingaben, wie sie im Formular stehen (Zahlen noch als Text)
export type FormValues = Record<string, AnswerValue>

// Prüft alle Antworten; gibt sie sendefertig zurück oder den ersten Fehler
export function collectAnswers(questions: Question[], values: FormValues, kept: string[]): { answers: FormValues } | { error: string } {
  const answers: FormValues = {}
  for (const q of questions) {
    if (q.kind === 'pain') continue
    let v = values[q.id] ?? null
    if (q.kind === 'number' && typeof v === 'string' && v.trim()) {
      const n = Number(v.trim().replace(',', '.'))
      v = Number.isNaN(n) ? v : n
    }
    const r = checkAnswer(q, v)
    if ('error' in r) return r
    if (r.value === null && q.required && !kept.includes(q.id)) return { error: `Es fehlt noch eine Antwort: „${q.text}“` }
    answers[q.id] = r.value
  }
  return { answers }
}

export const Optional = () => <span className="font-normal text-ink-tertiary">(freiwillig)</span>

export function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" className="chip-toggle !text-sm !px-4 !py-2" aria-pressed={on} onClick={onClick}>{children}</button>
}

function ScaleButton({ n, on, onClick, name, title }: { n: number; on: boolean; onClick: () => void; name: string; title?: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`${name}: ${n}${title ? `, ${title}` : ''}`}
      onClick={onClick}
      className={`h-11 rounded-lg border text-sm font-medium tabular-nums transition ${
        on ? 'bg-accent border-accent text-white' : 'border-border-tertiary bg-bg-input hover:border-border-strong'
      }`}
    >
      {n}
    </button>
  )
}

// Eine Frage im Fragebogen (Schmerzen haben eine eigene Darstellung in PlayerSurvey)
export function SurveyQuestionField({ q, game = false, value, onChange, kept = false }: {
  q: Question; game?: boolean; value: AnswerValue; onChange: (v: AnswerValue) => void
  kept?: boolean // vertrauliche Antwort liegt schon vor, wird hier aber nicht gezeigt
}) {
  const text = questionText(q, game)
  const name = STANDARD_LABEL[q.id] ?? text
  const title = <>{text} {!q.required && <Optional />}</>
  const note = q.medicalOnly && (
    <p className="text-[11px] text-ink-tertiary mt-1.5">
      Diese Antwort sehen nur Physio und Admins.{kept && ' Du hast schon geantwortet. Ohne neue Angabe bleibt das so.'}
    </p>
  )

  if (q.kind === 'scale') {
    return (
      <fieldset>
        <legend className="text-sm font-medium mb-2">{title}</legend>
        <div className="grid grid-cols-5 gap-1.5">
          {[1, 2, 3, 4, 5].map((n) => (
            <ScaleButton key={n} n={n} name={name} on={value === n} title={n === 1 ? q.low : n === 5 ? q.high : undefined}
              onClick={() => onChange(value === n && !q.required ? null : n)} />
          ))}
        </div>
        {(q.low || q.high) && <div className="flex justify-between gap-4 text-[11px] text-ink-tertiary mt-1"><span>{q.low}</span><span className="text-right">{q.high}</span></div>}
        {note}
      </fieldset>
    )
  }
  if (q.kind === 'rpe') {
    return (
      <fieldset>
        <legend className="text-sm font-medium mb-2">{title}</legend>
        <div className="grid grid-cols-6 gap-1.5">
          {RPE_LABELS.map((l, n) => (
            <ScaleButton key={n} n={n} name={name} title={l} on={value === n} onClick={() => onChange(value === n && !q.required ? null : n)} />
          ))}
        </div>
        <div className="text-xs text-ink-secondary mt-1.5" aria-live="polite">
          {typeof value === 'number' ? `${value} = ${RPE_LABELS[value]}` : '0 = gar nicht anstrengend, 10 = maximal'}
        </div>
      </fieldset>
    )
  }
  if (q.kind === 'yesno') {
    return (
      <fieldset>
        <legend className="text-sm font-medium mb-2">{title}</legend>
        <div className="flex gap-2">
          <Chip on={value === false} onClick={() => onChange(value === false && !q.required ? null : false)}>Nein</Chip>
          <Chip on={value === true} onClick={() => onChange(value === true && !q.required ? null : true)}>Ja</Chip>
        </div>
        {note}
      </fieldset>
    )
  }
  const shown = value == null ? '' : typeof value === 'number' ? String(value).replace('.', ',') : String(value)
  return (
    <label className="block">
      <span className="block text-sm font-medium">{title}</span>
      {q.kind === 'number' ? (
        <input className="input mt-2 max-w-[8rem]" inputMode={q.id === 'minutes' ? 'numeric' : 'decimal'} maxLength={8}
          placeholder={q.id === 'sleepHours' ? 'z. B. 7,5' : undefined} value={shown} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <textarea className="textarea mt-2" rows={2} maxLength={q.id === 'comment' ? 1000 : 500} value={shown} onChange={(e) => onChange(e.target.value)} />
      )}
      {note}
    </label>
  )
}
