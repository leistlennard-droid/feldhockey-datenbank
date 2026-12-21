'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { AVAILABILITY_REASONS } from '@/lib/labels'

export function AvailabilityQuickAdd({ players }: { players: { id: string; name: string }[] }) {
  const router = useRouter()
  const today = new Date().toISOString().slice(0, 10)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [f, setF] = useState({ playerId: '', reason: 'URLAUB', startDate: today, endDate: '', note: '' })

  async function create(e: React.FormEvent) {
    e.preventDefault()
    if (!f.playerId) { setError('Bitte eine Spielerin wählen.'); return }
    setBusy(true); setError(null)
    const res = await fetch('/api/availability', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerId: f.playerId,
        reason: f.reason,
        startDate: f.startDate,
        endDate: f.endDate || null,
        note: f.note || null,
      }),
    })
    setBusy(false)
    if (res.ok) {
      setF({ playerId: '', reason: 'URLAUB', startDate: today, endDate: '', note: '' })
      setOpen(false)
      router.refresh()
    } else setError((await res.json().catch(() => ({}))).error ?? 'Fehler beim Speichern')
  }

  if (!open) {
    return <button className="btn btn-primary" onClick={() => setOpen(true)}>+ Abwesenheit</button>
  }

  return (
    <form onSubmit={create} className="card bg-bg-secondary space-y-2">
      {error && <p className="text-sm text-danger-text">{error}</p>}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
        <div className="md:col-span-2">
          <label className="label">Spielerin *</label>
          <select className="select" value={f.playerId} onChange={(e) => setF({ ...f, playerId: e.target.value })}>
            <option value="">– wählen –</option>
            {players.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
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
      <div className="flex gap-2 justify-end">
        <button type="button" className="btn" onClick={() => setOpen(false)}>Abbrechen</button>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? '…' : 'Speichern'}</button>
      </div>
    </form>
  )
}
