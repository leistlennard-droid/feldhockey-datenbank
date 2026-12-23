'use client'

import { useState, type ReactNode } from 'react'
import { useAction } from '@/lib/useAction'
import { WEEKDAY_SHORT, type TrainingTime } from '@/lib/survey'

type Settings = { wellnessEnabled: boolean; wellnessDays: number[]; sessionFeedbackEnabled: boolean; trainingTimes: TrainingTime[] }

export function Switch({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)}
      className={`relative w-11 h-6 shrink-0 rounded-full transition-colors disabled:opacity-60 ${on ? 'bg-accent' : 'bg-border-strong'}`}>
      <span className={`absolute left-0.5 top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-5' : ''}`} />
    </button>
  )
}

function Row({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <h2 className="text-[15px] font-semibold">{title}</h2>
        <p className="text-sm text-ink-secondary mt-0.5">{text}</p>
      </div>
      {children}
    </div>
  )
}

export function SurveySettings({ teamId, initial }: { teamId: string; initial: Settings }) {
  const { busy, error, setError, run } = useAction()
  const [s, setS] = useState(initial)
  const [times, setTimes] = useState(initial.trainingTimes)
  const [saved, setSaved] = useState(false)
  const dirty = JSON.stringify(times) !== JSON.stringify(s.trainingTimes)

  async function save(patch: Partial<Settings>) {
    const before = s
    setS({ ...s, ...patch })
    setSaved(false)
    if (await run(`/api/surveys/teams/${teamId}`, 'PATCH', patch)) setSaved(true)
    else setS(before)
  }
  const toggleDay = (d: number) =>
    save({ wellnessDays: s.wellnessDays.includes(d) ? s.wellnessDays.filter((x) => x !== d) : [...s.wellnessDays, d].sort() })
  const setTime = (id: string, patch: Partial<TrainingTime>) => setTimes(times.map((t) => (t.id === id ? { ...t, ...patch } : t)))

  return (
    <div className="space-y-4 max-w-2xl">
      <div className="card space-y-3">
        <Row title="Befinden" text="Wie es den Spielern geht. Die Fragen änderst du unter „Fragen“. Erinnerung um 8:00 Uhr, offen bis 18 Uhr.">
          <Switch label="Fragebogen zum Befinden" on={s.wellnessEnabled} disabled={busy}
            onChange={(v) => (v && s.wellnessDays.length === 0 ? setError('Bitte zuerst mindestens einen Wochentag wählen.') : save({ wellnessEnabled: v }))} />
        </Row>
        <div>
          <div className="label">An diesen Tagen</div>
          <div className="flex flex-wrap gap-2">
            {WEEKDAY_SHORT.map((l, i) => (
              <button key={l} type="button" className="chip-toggle" aria-pressed={s.wellnessDays.includes(i + 1)}
                disabled={busy || (s.wellnessEnabled && s.wellnessDays.length === 1 && s.wellnessDays[0] === i + 1)} onClick={() => toggleDay(i + 1)}>
                {l}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="card">
        <Row title="Nach Training und Spiel" text="Wie anstrengend und wie gut es war. Erinnerung um 22:15 Uhr, offen bis 12 Uhr am nächsten Tag. Einzelne Termine stellst du unter „Termine“ um.">
          <Switch label="Fragebogen nach Training und Spiel" on={s.sessionFeedbackEnabled} disabled={busy} onChange={(v) => save({ sessionFeedbackEnabled: v })} />
        </Row>
      </div>
      <form className="card" onSubmit={(e) => { e.preventDefault(); save({ trainingTimes: times }) }}>
        <h2 className="text-[15px] font-semibold">Feste Trainingszeiten</h2>
        <p className="text-sm text-ink-secondary mt-0.5 mb-3">Daraus legt der Hub die Trainings der nächsten zwei Wochen an. Schon eingetragene Trainings werden übernommen, nicht verdoppelt.</p>
        <div className="space-y-2">
          {times.map((t) => (
            <div key={t.id} className="flex flex-wrap items-center gap-2">
              <select className="select !w-24" aria-label="Wochentag" value={t.weekday} onChange={(e) => setTime(t.id, { weekday: Number(e.target.value) })}>
                {WEEKDAY_SHORT.map((l, i) => <option key={l} value={i + 1}>{l}</option>)}
              </select>
              <input type="time" required className="input !w-32" aria-label="Beginn" value={t.start} onChange={(e) => setTime(t.id, { start: e.target.value })} />
              <span className="text-ink-tertiary">bis</span>
              <input type="time" required className="input !w-32" aria-label="Ende" value={t.end} onChange={(e) => setTime(t.id, { end: e.target.value })} />
              <button type="button" className="btn btn-ghost text-xs" onClick={() => setTimes(times.filter((x) => x.id !== t.id))}>Entfernen</button>
            </div>
          ))}
          {times.length === 0 && <p className="text-sm text-ink-tertiary">Noch keine Trainingszeiten.</p>}
        </div>
        <div className="flex gap-2 mt-3">
          <button type="button" className="btn" onClick={() => setTimes([...times, { id: Math.random().toString(36).slice(2, 10).padEnd(8, '0'), weekday: 2, start: '19:00', end: '20:30' }])}>
            + Trainingszeit
          </button>
          {dirty && <button type="submit" className="btn btn-primary" disabled={busy}>Trainingszeiten speichern</button>}
        </div>
      </form>
      <p className="text-sm min-h-5" role="status">
        {error ? <span className="text-danger-text">{error}</span> : saved && <span className="text-success-text">Gespeichert.</span>}
      </p>
    </div>
  )
}
