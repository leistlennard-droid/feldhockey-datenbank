'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

const REASONS = [
  'Vereinswechsel',
  'Wechsel in den Erwachsenenbereich',
  'Wechsel in anderes Team',
  'Karriereende',
  'Längere Pause / inaktiv',
  'Sonstiges',
]

export function PlayerArchiveAction({
  playerId,
  playerName,
  archived,
}: {
  playerId: string
  playerName: string
  archived: boolean
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reason, setReason] = useState(REASONS[0])
  const [note, setNote] = useState('')

  async function archive(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const finalReason = note.trim() ? `${reason} – ${note.trim()}` : reason
    const res = await fetch(`/api/players/${playerId}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: finalReason }),
    })
    setBusy(false)
    if (res.ok) {
      setOpen(false)
      router.push('/')
      router.refresh()
    } else {
      setError((await res.json()).error ?? 'Fehler')
    }
  }

  async function reactivate() {
    if (!confirm(`${playerName} wieder aktiv setzen?`)) return
    const res = await fetch(`/api/players/${playerId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'AVAILABLE', leftReason: null }),
    })
    if (res.ok) { router.refresh() } else { setError((await res.json()).error ?? 'Fehler') }
  }

  async function hardDelete() {
    if (!confirm(`${playerName} ENDGÜLTIG löschen? Alle Tests, Gespräche, Ausfälle & der Verlauf werden unwiderruflich entfernt.`)) return
    const res = await fetch(`/api/players/${playerId}?hard=true`, { method: 'DELETE' })
    if (res.ok) { router.push('/'); router.refresh() } else { setError((await res.json()).error ?? 'Fehler') }
  }

  if (archived) {
    return (
      <div className="flex gap-2">
        <button className="btn" onClick={reactivate}>Reaktivieren</button>
        <button className="btn" onClick={hardDelete}>Endgültig löschen</button>
      </div>
    )
  }

  if (!open) {
    return <button className="btn" onClick={() => setOpen(true)}>Archivieren / Löschen</button>
  }

  return (
    <div className="fixed inset-0 z-[60] bg-black/30 backdrop-blur-[2px] flex items-start justify-center p-4 overflow-y-auto" onClick={() => setOpen(false)}>
      <div className="card w-full max-w-md mt-16" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-3">
          <h3 className="section-title mb-0">{playerName} archivieren</h3>
          <button className="btn" onClick={() => setOpen(false)}>Schließen</button>
        </div>
        {error && <p className="text-sm text-danger-text mb-2">{error}</p>}
        <form onSubmit={archive} className="space-y-2">
          <div>
            <label className="label">Grund *</label>
            <select className="select" value={reason} onChange={(e) => setReason(e.target.value)}>
              {REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Details (optional)</label>
            <input className="input" placeholder="z.B. wechselt zu HC Nord" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <p className="text-[11px] text-ink-tertiary">
            Archivieren behält alle Daten & die Historie — die Spielerin wird nur aus dem
            aktiven Kader ausgeblendet (Filter „Alle" zeigt sie weiter).
          </p>
          <div className="flex justify-between pt-1">
            <button type="button" className="btn" onClick={hardDelete}>Endgültig löschen</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? '…' : 'Archivieren'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
