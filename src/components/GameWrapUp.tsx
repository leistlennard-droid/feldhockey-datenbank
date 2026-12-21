'use client'

import { useState } from 'react'
import { createPortal } from 'react-dom'

type P = { id: string; name: string; jersey: number | null }
type Row = { rating: string; goals: number; assists: number }

const EVENT_TYPES = [
  ['GAME', 'Ligaspiel'],
  ['TEST_MATCH', 'Testspiel'],
  ['TOURNAMENT', 'Turnier'],
] as const

// „Spiel abschließen“ an der Aufstellung: alle Eingesetzten in einer Liste bewerten
export function GameWrapUp({ players, date, opponent }: { players: P[]; date: string; opponent: string | null }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [eventType, setEventType] = useState<string>('GAME')
  const [opp, setOpp] = useState(opponent ?? '')
  const [result, setResult] = useState('')
  const [rows, setRows] = useState<Record<string, Row>>(
    Object.fromEntries(players.map((p) => [p.id, { rating: '', goals: 0, assists: 0 }])),
  )

  function set(id: string, patch: Partial<Row>) {
    setRows((r) => ({ ...r, [id]: { ...r[id], ...patch } }))
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setErr(null)
    const res = await fetch('/api/game-stats/bulk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        date, eventType, opponent: opp.trim() || null, result: result.trim() || null,
        entries: players.map((p) => ({
          playerId: p.id,
          coachRating: rows[p.id].rating ? Number(rows[p.id].rating) : null,
          goals: rows[p.id].goals,
          assists: rows[p.id].assists,
        })),
      }),
    })
    setBusy(false)
    if (res.ok) {
      const j = await res.json()
      setMsg(`${j.created} Spielerinnen gespeichert${j.skipped ? `, ${j.skipped} waren schon erfasst` : ''}.`)
      setOpen(false)
    } else {
      setErr((await res.json()).error ?? 'Fehler beim Speichern')
    }
  }

  if (players.length === 0) return null

  return (
    <>
      {msg && <span className="text-sm text-success-text self-center" role="status">{msg}</span>}
      <button type="button" className="btn btn-primary" onClick={() => { setOpen(true); setMsg(null) }}>
        Spiel abschließen
      </button>
      {open && createPortal(
        <div className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto" onClick={() => setOpen(false)}>
          <form className="card w-full max-w-2xl mt-10" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="section-title mb-0">Spiel abschließen</h3>
              <button type="button" className="btn" onClick={() => setOpen(false)}>Schließen</button>
            </div>
            <div className="grid grid-cols-3 gap-2 mb-3">
              <div>
                <label className="label">Art</label>
                <select className="select" value={eventType} onChange={(e) => setEventType(e.target.value)}>
                  {EVENT_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Gegner</label>
                <input className="input" value={opp} onChange={(e) => setOpp(e.target.value)} />
              </div>
              <div>
                <label className="label">Ergebnis</label>
                <input className="input" placeholder="3:2" value={result} onChange={(e) => setResult(e.target.value)} />
              </div>
            </div>
            <div className="overflow-x-auto -mx-4 px-4">
              <table className="table-list table-compact">
                <thead>
                  <tr><th>Spielerin</th><th className="text-center">Note 1–10</th><th className="text-center">Tore</th><th className="text-center">Assists</th></tr>
                </thead>
                <tbody>
                  {players.map((p) => (
                    <tr key={p.id}>
                      <td className="font-medium whitespace-nowrap">
                        {p.jersey != null && <span className="text-ink-tertiary mr-1.5">#{p.jersey}</span>}
                        {p.name}
                      </td>
                      <td className="text-center">
                        <select className="select h-9 w-24 mx-auto" value={rows[p.id].rating} onChange={(e) => set(p.id, { rating: e.target.value })}>
                          <option value="">–</option>
                          {Array.from({ length: 19 }, (_, i) => 1 + i * 0.5).map((v) => (
                            <option key={v} value={String(v)}>{v.toFixed(1)}</option>
                          ))}
                        </select>
                      </td>
                      <td className="text-center"><Stepper value={rows[p.id].goals} onChange={(v) => set(p.id, { goals: v })} /></td>
                      <td className="text-center"><Stepper value={rows[p.id].assists} onChange={(v) => set(p.id, { assists: v })} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {err && <p className="text-sm text-danger-text mt-2">{err}</p>}
            <div className="flex justify-end mt-3">
              <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? '…' : 'Für alle speichern'}</button>
            </div>
          </form>
        </div>,
        document.body,
      )}
    </>
  )
}

function Stepper({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <span className="inline-flex items-center gap-1">
      <button type="button" className="icon-btn w-7 h-7" onClick={() => onChange(Math.max(0, value - 1))} aria-label="weniger">−</button>
      <span className="w-5 text-center tabular-nums">{value}</span>
      <button type="button" className="icon-btn w-7 h-7" onClick={() => onChange(value + 1)} aria-label="mehr">+</button>
    </span>
  )
}
