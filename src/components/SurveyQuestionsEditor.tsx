'use client'

import { useEffect, useState } from 'react'
import { useAction } from '@/lib/useAction'
import { Switch } from '@/components/SurveySettings'
import { Chip, Optional, SurveyQuestionField, type FormValues } from '@/components/SurveyQuestionField'
import {
  CUSTOM_KINDS, isCustom, KIND_LABEL, MAX_QUESTIONS, newQuestionId, questionKey, questionText, STANDARD_LABEL, STANDARD_QUESTIONS,
  type Question, type SurveyForm, type SurveyQuestions,
} from '@/lib/surveyQuestions'

type Other = { id: string; label: string; questions: SurveyQuestions }

const FORMS: { key: SurveyForm; title: string }[] = [
  { key: 'wellness', title: 'Befinden' },
  { key: 'session', title: 'Nach Training und Spiel' },
]
// Was fehlt, wenn eine Standardfrage aus ist
const OFF_HINT: Record<string, string> = {
  rpe: 'Ohne diese Frage gibt es keine Belastungswerte.',
  minutes: 'Ohne diese Frage gibt es für Spiele und Trainings ohne Uhrzeit keine Belastungswerte.',
  pain: 'Ohne diese Frage bekommt die Physio keine Schmerzmeldungen.',
}

export function SurveyQuestionsEditor({ teamId, initial, others }: { teamId: string; initial: SurveyQuestions; others: Other[] }) {
  const { busy, error, run } = useAction()
  const [form, setForm] = useState<SurveyForm>('wellness')
  const [saved, setSaved] = useState(initial)
  const [q, setQ] = useState(initial)
  const [open, setOpen] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const dirty = JSON.stringify(q) !== JSON.stringify(saved)
  const list = q[form]

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const change = (next: SurveyQuestions) => {
    setDone(false)
    setQ(next)
  }
  const setList = (next: Question[]) => change({ ...q, [form]: next })
  const patch = (id: string, p: Partial<Question>) => setList(list.map((x) => (x.id === id ? { ...x, ...p } : x)))
  const move = (i: number, by: number) => {
    const next = [...list]
    ;[next[i], next[i + by]] = [next[i + by], next[i]]
    setList(next)
  }
  function add() {
    const id = newQuestionId()
    setList([...list, { id, kind: 'scale', text: '', low: '', high: '', required: false, on: true }])
    setOpen(id)
  }
  async function save() {
    const standard = JSON.stringify(q) === JSON.stringify(STANDARD_QUESTIONS)
    if (await run(`/api/surveys/teams/${teamId}`, 'PATCH', { surveyQuestions: standard ? null : q })) {
      setSaved(q)
      setDone(true)
      setOpen(null)
    }
  }

  const before = new Set(FORMS.flatMap((f) => saved[f.key].filter((x) => x.on).map((x) => questionKey(f.key, x))))
  const toAsk = FORMS.flatMap((f) => q[f.key].filter((x) => x.on).map((x) => questionKey(f.key, x))).filter((k) => k && !before.has(k)).length

  return (
    <div className="grid xl:grid-cols-[minmax(0,1fr)_22rem] gap-4 items-start">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Fragebogen">
            {FORMS.map((f) => (
              <button key={f.key} type="button" className="chip-toggle" aria-pressed={form === f.key} onClick={() => { setForm(f.key); setOpen(null) }}>{f.title}</button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {others.length > 0 && (
              <select className="select !w-auto text-xs" aria-label="Fragen einer anderen Mannschaft übernehmen" value=""
                onChange={(e) => {
                  const o = others.find((x) => x.id === e.target.value)
                  if (o && confirm(`Beide Fragebögen durch die Fragen von ${o.label} ersetzen? Gespeichert wird erst mit „Speichern“.`)) change(o.questions)
                }}>
                <option value="">Übernehmen von …</option>
                {others.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
              </select>
            )}
            <button type="button" className="btn btn-ghost text-xs"
              onClick={() => { if (confirm('Beide Fragebögen auf die Standardfragen zurücksetzen? Eigene Fragen entfallen. Gespeichert wird erst mit „Speichern“.')) change(STANDARD_QUESTIONS) }}>
              Zurücksetzen
            </button>
          </div>
        </div>

        <ul className="card !p-0 divide-y divide-border-tertiary">
          {list.map((x, i) => (
            <li key={x.id} className="p-3">
              <div className="flex items-center gap-2">
                <div className="flex flex-col shrink-0">
                  <button type="button" className="icon-btn !w-7 !h-6" aria-label={`„${x.text}“ nach oben`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                  <button type="button" className="icon-btn !w-7 !h-6" aria-label={`„${x.text}“ nach unten`} disabled={i === list.length - 1} onClick={() => move(i, 1)}>↓</button>
                </div>
                <button type="button" className={`flex-1 min-w-0 text-left ${x.on ? '' : 'opacity-50'}`} aria-expanded={open === x.id} onClick={() => setOpen(open === x.id ? null : x.id)}>
                  <span className="block text-sm font-medium break-words">{x.text || 'Neue Frage'}</span>
                  <span className="block text-xs text-ink-tertiary">
                    {[KIND_LABEL[x.kind], !x.required && 'freiwillig', x.medicalOnly && 'nur Physio und Admins', isCustom(x) && 'eigene Frage'].filter(Boolean).join(' · ')}
                  </span>
                </button>
                <button type="button" className="btn btn-ghost text-xs" onClick={() => setOpen(open === x.id ? null : x.id)}>{open === x.id ? 'Fertig' : 'Ändern'}</button>
                <Switch label={`Frage „${x.text}“`} on={x.on} onChange={(on) => patch(x.id, { on })} />
              </div>
              {!x.on && OFF_HINT[x.id] && <p className="text-xs text-warn-text mt-1.5 pl-9">{OFF_HINT[x.id]}</p>}
              {open === x.id && (
                <EditQuestion q={x} form={form} patch={(p) => patch(x.id, p)}
                  isNew={!saved[form].some((s) => s.id === x.id)}
                  onRemove={() => { setList(list.filter((y) => y.id !== x.id)); setOpen(null) }} />
              )}
            </li>
          ))}
        </ul>
        <button type="button" className="btn" disabled={list.length >= MAX_QUESTIONS} onClick={add}>+ Eigene Frage</button>

        {(dirty || done || error) && (
          <div className="sticky bottom-20 lg:bottom-4 z-10 card flex flex-wrap items-center gap-3 !py-3">
            <button type="button" className="btn btn-primary" disabled={busy || !dirty} onClick={save}>{busy ? 'Wird gespeichert …' : 'Speichern'}</button>
            {dirty && <button type="button" className="btn" disabled={busy} onClick={() => { setQ(saved); setOpen(null) }}>Verwerfen</button>}
            <p className="text-xs flex-1 min-w-[12rem]" role="status">
              {error ? <span className="text-danger-text">{error}</span>
                : done ? <span className="text-success-text">Gespeichert.</span>
                : dirty && toAsk > 0 ? <span className="text-ink-secondary">{toAsk === 1 ? 'Eine Frage ist' : `${toAsk} Fragen sind`} neu oder umformuliert. Spieler stimmen dem beim nächsten Öffnen kurz zu, unter 18 auch die Eltern.</span>
                : dirty ? <span className="text-ink-secondary">Noch nicht gespeichert.</span> : null}
            </p>
          </div>
        )}
      </div>
      <Preview key={form} form={form} questions={list} />
    </div>
  )
}

function EditQuestion({ q, form, patch, isNew, onRemove }: {
  q: Question; form: SurveyForm; patch: (p: Partial<Question>) => void; isNew: boolean; onRemove: () => void
}) {
  const custom = isCustom(q)
  return (
    <div className="mt-3 pl-9 space-y-3">
      <label className="block">
        <span className="label">Frage</span>
        <input className="input" autoFocus={!q.text} maxLength={200} value={q.text} placeholder="z. B. Hast du heute genug getrunken?" onChange={(e) => patch({ text: e.target.value })} />
      </label>
      {form === 'session' && (
        <label className="block">
          <span className="label">Nach Spielen anders fragen (freiwillig)</span>
          <input className="input" maxLength={200} value={q.textGame ?? ''} onChange={(e) => patch({ textGame: e.target.value })} />
        </label>
      )}
      {custom && isNew && (
        <label className="block">
          <span className="label">Antwort</span>
          <select className="select !w-auto" value={q.kind} onChange={(e) => patch({ kind: e.target.value as Question['kind'] })}>
            {CUSTOM_KINDS.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
          </select>
        </label>
      )}
      {q.kind === 'scale' && (
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="block"><span className="label">1 bedeutet</span><input className="input" maxLength={40} value={q.low ?? ''} placeholder="z. B. sehr schlecht" onChange={(e) => patch({ low: e.target.value })} /></label>
          <label className="block"><span className="label">5 bedeutet</span><input className="input" maxLength={40} value={q.high ?? ''} placeholder="z. B. sehr gut" onChange={(e) => patch({ high: e.target.value })} /></label>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        {q.kind !== 'pain' && (
          <label className="flex items-center gap-2"><input type="checkbox" checked={q.required} onChange={(e) => patch({ required: e.target.checked })} />Muss beantwortet werden</label>
        )}
        {custom && (
          <label className="flex items-center gap-2"><input type="checkbox" checked={!!q.medicalOnly} onChange={(e) => patch({ medicalOnly: e.target.checked || undefined })} />Antwort sehen nur Physio und Admins</label>
        )}
        {custom && <button type="button" className="btn btn-ghost text-xs text-danger-text" onClick={onRemove}>Frage entfernen</button>}
      </div>
      <p className="text-xs text-ink-tertiary">
        {custom
          ? 'Die Antworten stehen in der Übersicht beim Spieler. In den Gesamtwert und die Warnhinweise fließen sie nicht ein. Frühere Antworten bleiben auch nach dem Entfernen erhalten.'
          : `In den Auswertungen heißt diese Frage weiter „${STANDARD_LABEL[q.id]}“.${q.kind === 'scale' ? ' 1 muss der schlechteste und 5 der beste Wert bleiben.' : ''} Für ein anderes Thema lege besser eine eigene Frage an.`}
      </p>
    </div>
  )
}

function Preview({ form, questions }: { form: SurveyForm; questions: Question[] }) {
  const [v, setV] = useState<FormValues>({})
  const [game, setGame] = useState(false)
  return (
    <aside className="xl:sticky xl:top-20" aria-label="Vorschau">
      <div className="flex items-center justify-between gap-2 mb-2 min-h-8">
        <h2 className="text-xs font-medium text-ink-secondary">So sehen es die Spieler</h2>
        {form === 'session' && (
          <div className="flex gap-1">
            <button type="button" className="chip-toggle" aria-pressed={!game} onClick={() => setGame(false)}>Training</button>
            <button type="button" className="chip-toggle" aria-pressed={game} onClick={() => setGame(true)}>Spiel</button>
          </div>
        )}
      </div>
      <div className="card space-y-5 xl:max-h-[calc(100vh-9rem)] overflow-y-auto">
        <h3 className="section-title mb-0">{form === 'wellness' ? 'Wie geht es dir heute?' : game ? 'Spiel gegen …' : 'Training'}</h3>
        {questions.filter((q) => q.on).map((q) => q.kind === 'pain' ? (
          <fieldset key={q.id}>
            <legend className="text-sm font-medium mb-2">{questionText(q, false)} <Optional /></legend>
            <div className="flex gap-2">
              <Chip on={!v.pain} onClick={() => setV({ ...v, pain: false })}>Nein</Chip>
              <Chip on={!!v.pain} onClick={() => setV({ ...v, pain: true })}>Ja</Chip>
            </div>
          </fieldset>
        ) : (
          <SurveyQuestionField key={q.id} q={{ ...q, text: q.text || 'Neue Frage' }} game={game} value={v[q.id] ?? null} onChange={(x) => setV({ ...v, [q.id]: x })} />
        ))}
      </div>
    </aside>
  )
}
