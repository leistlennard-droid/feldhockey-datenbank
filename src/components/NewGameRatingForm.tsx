'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

const EVENTS = [
  ['GAME', 'Spiel'],
  ['TRAINING', 'Training'],
  ['TOURNAMENT', 'Turnier'],
  ['TEST_MATCH', 'Testspiel'],
] as const

export function NewGameRatingForm({ playerId }: { playerId: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [f, setF] = useState({
    date: new Date().toISOString().slice(0, 10),
    eventType: 'GAME',
    opponent: '',
    homeAway: 'HOME',
    result: '',
    minutesPlayed: '',
    coachRating: '',
    goals: '',
    assists: '',
    notes: '',
  })

  function set<K extends keyof typeof f>(k: K, v: string) {
    setF((p) => ({ ...p, [k]: v }))
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const res = await fetch('/api/game-stats', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerId,
        date: f.date,
        eventType: f.eventType,
        opponent: f.opponent || null,
        homeAway: f.eventType === 'TRAINING' ? null : f.homeAway,
        result: f.result || null,
        minutesPlayed: f.minutesPlayed ? parseInt(f.minutesPlayed, 10) : null,
        goals: f.goals ? parseInt(f.goals, 10) : 0,
        assists: f.assists ? parseInt(f.assists, 10) : 0,
        coachRating: f.coachRating ? parseFloat(f.coachRating) : null,
        notes: f.notes || null,
      }),
    })
    setBusy(false)
    if (res.ok) {
      setF({ ...f, opponent: '', result: '', minutesPlayed: '', coachRating: '', goals: '', assists: '', notes: '' })
      setOpen(false)
      router.refresh()
    } else {
      setError((await res.json()).error ?? 'Fehler beim Speichern')
    }
  }

  if (!open) {
    return <button className="btn" onClick={() => setOpen(true)}>+ Spiel-/Trainingsbewertung</button>
  }

  return (
    <form onSubmit={submit} className="space-y-2 border border-border-tertiary rounded-md p-3 bg-bg-secondary">
      {error && <p className="text-sm text-danger-text">{error}</p>}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        <div>
          <label className="label">Datum</label>
          <input type="date" className="input" value={f.date} onChange={(e) => set('date', e.target.value)} />
        </div>
        <div>
          <label className="label">Art</label>
          <select className="select" value={f.eventType} onChange={(e) => set('eventType', e.target.value)}>
            {EVENTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Gegner</label>
          <input className="input" value={f.opponent} onChange={(e) => set('opponent', e.target.value)} />
        </div>
        <div>
          <label className="label">Heim/Auswärts</label>
          <select className="select" value={f.homeAway} onChange={(e) => set('homeAway', e.target.value)} disabled={f.eventType === 'TRAINING'}>
            <option value="HOME">Heim</option>
            <option value="AWAY">Auswärts</option>
            <option value="NEUTRAL">Neutral</option>
          </select>
        </div>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        <div>
          <label className="label">Ergebnis</label>
          <input className="input" placeholder="3:2" value={f.result} onChange={(e) => set('result', e.target.value)} />
        </div>
        <div>
          <label className="label">Minuten</label>
          <input type="number" className="input" value={f.minutesPlayed} onChange={(e) => set('minutesPlayed', e.target.value)} />
        </div>
        <div>
          <label className="label">Tore</label>
          <input type="number" min={0} className="input" value={f.goals} onChange={(e) => set('goals', e.target.value)} />
        </div>
        <div>
          <label className="label">Assists</label>
          <input type="number" min={0} className="input" value={f.assists} onChange={(e) => set('assists', e.target.value)} />
        </div>
      </div>
      <div>
        <label className="label">Coach-Score (1–10) — deine subjektive Bewertung</label>
        <input type="number" step="0.1" min={1} max={10} className="input" value={f.coachRating} onChange={(e) => set('coachRating', e.target.value)} />
      </div>
      <div>
        <label className="label">Notizen / Beobachtungen</label>
        <textarea className="textarea" rows={2} value={f.notes} onChange={(e) => set('notes', e.target.value)} />
      </div>
      <div className="flex gap-2 justify-end">
        <button type="button" className="btn" onClick={() => setOpen(false)}>Abbrechen</button>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? '…' : 'Speichern'}</button>
      </div>
    </form>
  )
}
