'use client'

import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { AVAILABILITY_REASONS } from '@/lib/labels'

export function PlayerAvailabilityAction({
  playerId,
  playerName,
  variant = 'button',
}: {
  playerId: string
  playerName: string
  // 'menu' = als Eintrag im „…“-Zeilenmenü darstellen
  variant?: 'button' | 'menu'
}) {
  const router = useRouter()
  const today = () => new Date().toISOString().slice(0, 10)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [f, setF] = useState({ reason: 'URLAUB', startDate: today(), endDate: '', note: '' })

  function launch(e: React.MouseEvent) {
    e.stopPropagation()
    setF({ reason: 'URLAUB', startDate: today(), endDate: '', note: '' })
    setError(null)
    setOpen(true)
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setError(null)
    const res = await fetch('/api/availability', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerId,
        reason: f.reason,
        startDate: f.startDate,
        endDate: f.endDate || null,
        note: f.note || null,
      }),
    })
    setBusy(false)
    if (res.ok) { setOpen(false); router.refresh() }
    else setError((await res.json().catch(() => ({}))).error ?? 'Fehler beim Speichern')
  }

  return (
    <>
      {variant === 'menu' ? (
        <button type="button" className="menu-item" onClick={launch}>
          Abwesenheit eintragen
        </button>
      ) : (
        <button className="btn text-xs" onClick={launch} title="Abwesenheit eintragen (Urlaub/Arbeit/…)">
          + Abw.
        </button>
      )}

      {open && createPortal(
        <div
          className="fixed inset-0 z-[60] bg-black/30 backdrop-blur-[2px] flex items-start justify-center p-4 overflow-y-auto"
          onClick={(e) => { e.stopPropagation(); setOpen(false) }}
        >
          <form
            className="card w-full max-w-md mt-24 space-y-2"
            onClick={(e) => e.stopPropagation()}
            onSubmit={save}
          >
            <div className="flex items-center justify-between mb-1">
              <h3 className="section-title mb-0">Abwesenheit — {playerName}</h3>
              <button type="button" className="btn" onClick={() => setOpen(false)}>Schließen</button>
            </div>
            {error && <p className="text-sm text-danger-text">{error}</p>}
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="label">Grund</label>
                <select className="select" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })}>
                  {AVAILABILITY_REASONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Von *</label>
                <input type="date" className="input" required value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} />
              </div>
              <div>
                <label className="label">Bis</label>
                <input type="date" className="input" value={f.endDate} onChange={(e) => setF({ ...f, endDate: e.target.value })} />
              </div>
            </div>
            <div>
              <label className="label">Notiz (optional)</label>
              <input className="input" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn" onClick={() => setOpen(false)}>Abbrechen</button>
              <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? '…' : 'Eintragen'}</button>
            </div>
          </form>
        </div>,
        document.body,
      )}
    </>
  )
}
