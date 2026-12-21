'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

const FIELDS = [
  ['leadership', 'Führungsverhalten'],
  ['coachability', 'Coachability'],
  ['resilience', 'Resilienz'],
  ['teamIntegration', 'Teamintegration'],
  ['workEthic', 'Trainingsfleiß'],
  ['pressureResponse', 'Drucksituation'],
] as const

type FieldState = { value: number; na: boolean }

export function NewCharacterRatingForm({ playerId }: { playerId: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [notes, setNotes] = useState('')
  const [vals, setVals] = useState<Record<string, FieldState>>(
    Object.fromEntries(FIELDS.map(([k]) => [k, { value: 5, na: false }])),
  )

  function setField(k: string, patch: Partial<FieldState>) {
    setVals((p) => ({ ...p, [k]: { ...p[k], ...patch } }))
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const payload: Record<string, unknown> = { playerId, ratedAt: date, notes: notes || null }
    for (const [k] of FIELDS) {
      payload[k] = vals[k].na ? null : vals[k].value
    }
    const res = await fetch('/api/character-ratings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    setBusy(false)
    if (res.ok) {
      setVals(Object.fromEntries(FIELDS.map(([k]) => [k, { value: 5, na: false }])))
      setNotes('')
      setOpen(false)
      router.refresh()
    } else {
      setError((await res.json()).error ?? 'Fehler beim Speichern')
    }
  }

  if (!open) {
    return <button className="btn" onClick={() => setOpen(true)}>+ Charakter-Bewertung</button>
  }

  return (
    <form onSubmit={submit} className="space-y-3 border border-border-tertiary rounded-md p-3 bg-bg-secondary">
      {error && <p className="text-sm text-danger-text">{error}</p>}
      <div>
        <label className="label">Datum</label>
        <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
      </div>

      <div className="space-y-2.5">
        <div className="text-xs text-ink-secondary">Charakter (1–10) — Regler ziehen oder „nicht bewertet"</div>
        {FIELDS.map(([k, label]) => {
          const s = vals[k]
          return (
            <div key={k} className="grid grid-cols-[8.5rem_1fr_2.5rem_7rem] items-center gap-3">
              <span className="text-sm">{label}</span>
              <input
                type="range"
                min={1}
                max={10}
                step={0.5}
                value={s.value}
                disabled={s.na}
                onChange={(e) => setField(k, { value: parseFloat(e.target.value) })}
                className={`w-full accent-accent ${s.na ? 'opacity-40' : ''}`}
              />
              <span className={`text-sm text-right tabular-nums ${s.na ? 'text-ink-tertiary' : 'font-medium'}`}>
                {s.na ? '—' : s.value.toFixed(1)}
              </span>
              <label className="flex items-center gap-1.5 text-xs text-ink-secondary">
                <input
                  type="checkbox"
                  checked={s.na}
                  onChange={(e) => setField(k, { na: e.target.checked })}
                />
                nicht bewertet
              </label>
            </div>
          )
        })}
      </div>

      <div>
        <label className="label">Notizen</label>
        <textarea className="textarea" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <div className="flex gap-2 justify-end">
        <button type="button" className="btn" onClick={() => setOpen(false)}>Abbrechen</button>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? '…' : 'Speichern'}</button>
      </div>
    </form>
  )
}
