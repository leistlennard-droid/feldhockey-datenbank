'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { AVAILABILITY_REASONS, availabilityReasonLabel, formatDate } from '@/lib/labels'

export type AvailabilityRow = {
  id: string
  reason: string
  startDate: string // yyyy-mm-dd
  endDate: string | null
  note: string | null
}

export function AvailabilityManager({
  playerId,
  entries,
  editable = true,
  defaultOpen = false,
}: {
  playerId: string
  entries: AvailabilityRow[]
  editable?: boolean
  defaultOpen?: boolean
}) {
  const router = useRouter()
  const [open, setOpen] = useState(defaultOpen)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const today = new Date().toISOString().slice(0, 10)
  const [f, setF] = useState({ reason: 'URLAUB', startDate: today, endDate: '', note: '' })

  async function create(e: React.FormEvent) {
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
    if (res.ok) {
      setF({ reason: 'URLAUB', startDate: today, endDate: '', note: '' })
      setOpen(false)
      router.refresh()
    } else setError((await res.json().catch(() => ({}))).error ?? 'Fehler beim Speichern')
  }

  async function remove(id: string) {
    if (!confirm('Diese Abwesenheit löschen?')) return
    const res = await fetch(`/api/availability/${id}`, { method: 'DELETE' })
    if (res.ok) router.refresh()
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs text-ink-secondary">{entries.length} Einträge</p>
        {editable && !open && <button className="btn text-xs" onClick={() => setOpen(true)}>+ Abwesenheit</button>}
      </div>

      {error && <p className="text-sm text-danger-text mb-2">{error}</p>}

      {open && editable && (
        <form onSubmit={create} className="space-y-2 border border-border-tertiary rounded-md p-3 bg-bg-secondary mb-3">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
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
              <label className="label">Bis (optional)</label>
              <input type="date" className="input" value={f.endDate} onChange={(e) => setF({ ...f, endDate: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="label">Notiz (optional)</label>
            <input className="input" placeholder="z.B. Familienurlaub, Schichtdienst" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
          </div>
          <div className="flex gap-2 justify-end">
            <button type="button" className="btn" onClick={() => setOpen(false)}>Abbrechen</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? '…' : 'Speichern'}</button>
          </div>
        </form>
      )}

      {entries.length === 0 ? (
        <p className="text-sm text-ink-secondary py-2">Keine Abwesenheiten erfasst.</p>
      ) : (
        <table className="table-list">
          <thead>
            <tr><th>Grund</th><th>Zeitraum</th><th>Notiz</th><th></th></tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id}>
                <td className="font-medium">{availabilityReasonLabel(e.reason)}</td>
                <td className="text-ink-secondary">
                  {formatDate(e.startDate)}{e.endDate && e.endDate !== e.startDate ? ` – ${formatDate(e.endDate)}` : ''}
                </td>
                <td className="text-ink-tertiary">{e.note ?? '—'}</td>
                <td className="text-right">
                  {editable && <button className="btn text-xs" onClick={() => remove(e.id)}>×</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
