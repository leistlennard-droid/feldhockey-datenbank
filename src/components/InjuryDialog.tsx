'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ABSENCE_TYPES, formatDate } from '@/lib/labels'

type PlayerOpt = { id: string; name: string; team: string }
type UpdateRow = { id: string; date: string; note: string; expectedReturn: string | null }

export function InjuryDialog({ players }: { players: PlayerOpt[] }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Schritt 1 — Verletzung
  const [playerId, setPlayerId] = useState('')
  const [pQuery, setPQuery] = useState('')
  const [listOpen, setListOpen] = useState(false)
  const [type, setType] = useState('INJURY')
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10))
  const [expectedReturn, setExpectedReturn] = useState('')
  const [diagnosis, setDiagnosis] = useState('')
  const [notes, setNotes] = useState('')

  // Schritt 2 — Verlauf
  const [absenceId, setAbsenceId] = useState<string | null>(null)
  const [savedFor, setSavedFor] = useState('')
  const [updates, setUpdates] = useState<UpdateRow[]>([])
  const [uDate, setUDate] = useState(new Date().toISOString().slice(0, 10))
  const [uNote, setUNote] = useState('')
  const [uReturn, setUReturn] = useState('')

  const matches = useMemo(() => {
    const q = pQuery.trim().toLowerCase()
    const base = q ? players.filter((p) => `${p.name} ${p.team}`.toLowerCase().includes(q)) : players
    return base.slice(0, 8)
  }, [players, pQuery])

  function reset() {
    setPlayerId(''); setPQuery(''); setType('INJURY')
    setStartDate(new Date().toISOString().slice(0, 10))
    setExpectedReturn(''); setDiagnosis(''); setNotes('')
    setAbsenceId(null); setSavedFor(''); setUpdates([])
    setUNote(''); setUReturn(''); setError(null)
  }

  async function createInjury(e: React.FormEvent) {
    e.preventDefault()
    if (!playerId) { setError('Bitte eine Spielerin wählen.'); return }
    setBusy(true); setError(null)
    const res = await fetch('/api/absences', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerId, type, startDate,
        expectedReturn: expectedReturn || null,
        diagnosis: diagnosis || null,
        notes: notes || null,
      }),
    })
    setBusy(false)
    if (res.ok) {
      const a = await res.json()
      setAbsenceId(a.id)
      setSavedFor(players.find((p) => p.id === playerId)?.name ?? 'Spielerin')
      router.refresh()
    } else {
      setError((await res.json()).error ?? 'Fehler beim Speichern')
    }
  }

  async function addUpdate(e: React.FormEvent) {
    e.preventDefault()
    if (!absenceId || !uNote.trim()) return
    setBusy(true); setError(null)
    const res = await fetch('/api/absence-updates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ absenceId, date: uDate, note: uNote, expectedReturn: uReturn || null }),
    })
    setBusy(false)
    if (res.ok) {
      const u = await res.json()
      setUpdates((arr) => [
        ...arr,
        { id: u.id, date: u.date, note: u.note, expectedReturn: u.expectedReturn },
      ])
      setUNote(''); setUReturn('')
      router.refresh()
    } else {
      setError((await res.json()).error ?? 'Fehler beim Speichern')
    }
  }

  if (!open) {
    return (
      <button className="btn" onClick={() => { reset(); setOpen(true) }}>+ Verletzung</button>
    )
  }

  return (
    <div className="card border-accent">
      <div className="flex items-center justify-between mb-3">
        <h3 className="section-title mb-0">Verletzung / Ausfall erfassen</h3>
        <button className="btn" onClick={() => { setOpen(false); reset() }}>Schließen</button>
      </div>
      {error && <p className="text-sm text-danger-text mb-2">{error}</p>}

      {!absenceId ? (
        <form onSubmit={createInjury} className="space-y-2">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            <div className="md:col-span-2">
              <label className="label">Spielerin *</label>
              <div className="relative">
                <input
                  className="input" placeholder="Spielerin suchen…" autoComplete="off"
                  value={pQuery}
                  onChange={(e) => { setPQuery(e.target.value); setPlayerId(''); setListOpen(true) }}
                  onFocus={() => setListOpen(true)}
                  onBlur={() => setTimeout(() => setListOpen(false), 150)}
                />
                {playerId && <span className="absolute right-2 top-1/2 -translate-y-1/2 text-success text-sm">✓</span>}
                {listOpen && (
                  <ul className="absolute z-10 mt-1 w-full max-h-56 overflow-auto rounded-md border border-border-tertiary bg-bg-primary shadow-lg">
                    {matches.map((p) => (
                      <li key={p.id}>
                        <button
                          type="button"
                          className="w-full text-left px-3 py-1.5 text-sm hover:bg-bg-secondary"
                          onMouseDown={() => { setPlayerId(p.id); setPQuery(p.name); setListOpen(false) }}
                        >
                          {p.name} <span className="text-ink-secondary">· {p.team}</span>
                        </button>
                      </li>
                    ))}
                    {matches.length === 0 && <li className="px-3 py-1.5 text-sm text-ink-secondary">Keine Treffer</li>}
                  </ul>
                )}
              </div>
            </div>
            <div>
              <label className="label">Art *</label>
              <select className="select" value={type} onChange={(e) => setType(e.target.value)}>
                {ABSENCE_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label">Beginn *</label>
              <input type="date" className="input" required value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div>
              <label className="label">Voraussichtlich zurück</label>
              <input type="date" className="input" value={expectedReturn} onChange={(e) => setExpectedReturn(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="label">Diagnose</label>
            <input className="input" placeholder="z.B. Innenbandanriss li. Knie" value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} />
          </div>
          <div>
            <label className="label">Notiz</label>
            <textarea className="textarea" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="flex justify-end">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? '…' : 'Verletzung anlegen'}
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-success-text">
            Verletzung für <strong>{savedFor}</strong> angelegt. Jetzt kannst du den Verlauf erfassen.
          </p>

          {updates.length > 0 && (
            <div className="space-y-1.5">
              {updates.map((u) => (
                <div key={u.id} className="text-sm border-b border-border-tertiary last:border-0 pb-1.5">
                  <span className="text-ink-secondary">{formatDate(u.date)}</span> — {u.note}
                  {u.expectedReturn && (
                    <span className="text-accent"> · neue Prognose: {formatDate(u.expectedReturn)}</span>
                  )}
                </div>
              ))}
            </div>
          )}

          <form onSubmit={addUpdate} className="space-y-2 border border-border-tertiary rounded-md p-3 bg-bg-secondary">
            <div className="text-xs font-medium">Verlaufseintrag</div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label">Datum</label>
                <input type="date" className="input" value={uDate} onChange={(e) => setUDate(e.target.value)} />
              </div>
              <div>
                <label className="label">Neue Prognose (optional)</label>
                <input type="date" className="input" value={uReturn} onChange={(e) => setUReturn(e.target.value)} />
              </div>
            </div>
            <div>
              <label className="label">Notiz *</label>
              <input className="input" required placeholder="z.B. Belastungssteigerung, schmerzfrei beim Laufen" value={uNote} onChange={(e) => setUNote(e.target.value)} />
            </div>
            <div className="flex justify-end">
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? '…' : 'Verlaufseintrag speichern'}
              </button>
            </div>
          </form>

          <div className="flex justify-between">
            <button className="btn" onClick={() => { reset() }}>Weitere Verletzung erfassen</button>
            <button className="btn" onClick={() => { setOpen(false); reset() }}>Fertig</button>
          </div>
        </div>
      )}
    </div>
  )
}
