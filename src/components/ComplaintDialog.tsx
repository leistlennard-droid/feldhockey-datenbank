'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { PlayerOption } from '@/components/QuickConversationForm'

export function ComplaintDialog({ players }: { players: PlayerOption[] }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [playerId, setPlayerId] = useState('')
  const [listOpen, setListOpen] = useState(false)
  const [complaint, setComplaint] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)

  const matches = useMemo(() => {
    const s = q.trim().toLowerCase()
    return (s ? players.filter((p) => `${p.name} ${p.team}`.toLowerCase().includes(s)) : players).slice(0, 8)
  }, [players, q])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!playerId) { setErr('Bitte eine Spielerin wählen.'); return }
    setBusy(true); setErr(null); setOk(null)
    const res = await fetch('/api/complaints', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId, complaint }),
    })
    setBusy(false)
    if (res.ok) {
      setOk('Beschwerde an Physio gemeldet.')
      setComplaint(''); setQ(''); setPlayerId('')
      router.refresh()
    } else {
      setErr((await res.json().catch(() => ({}))).error ?? 'Fehler')
    }
  }

  if (!open) {
    return <button className="btn" onClick={() => setOpen(true)}>🩺 Beschwerde melden</button>
  }

  return (
    <form onSubmit={submit} className="card w-full sm:w-[420px] space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="section-title mb-0">Beschwerde an Physio melden</h3>
        <button type="button" className="btn" onClick={() => setOpen(false)}>Schließen</button>
      </div>
      {err && <p className="text-sm text-danger-text">{err}</p>}
      {ok && <p className="text-sm text-success-text">{ok}</p>}

      <div className="relative">
        <label className="label">Spielerin *</label>
        <input
          className="input"
          placeholder="suchen…"
          value={q}
          autoComplete="off"
          onChange={(e) => { setQ(e.target.value); setPlayerId(''); setListOpen(true) }}
          onFocus={() => setListOpen(true)}
          onBlur={() => setTimeout(() => setListOpen(false), 150)}
        />
        {playerId && <span className="absolute right-2 top-8 text-success text-sm">✓</span>}
        {listOpen && (
          <ul className="absolute z-10 mt-1 w-full max-h-56 overflow-auto rounded-md border border-border-tertiary bg-bg-primary shadow-lg">
            {matches.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  className="w-full text-left px-3 py-1.5 text-sm hover:bg-bg-secondary"
                  onMouseDown={() => { setPlayerId(p.id); setQ(p.name); setListOpen(false) }}
                >
                  {p.name} <span className="text-ink-secondary">· {p.team}</span>
                </button>
              </li>
            ))}
            {matches.length === 0 && <li className="px-3 py-1.5 text-sm text-ink-secondary">Keine Treffer</li>}
          </ul>
        )}
      </div>

      <div>
        <label className="label">Beschwerde *</label>
        <textarea className="textarea" rows={2} required value={complaint} onChange={(e) => setComplaint(e.target.value)} placeholder="z.B. Knie nach Training, humpelt" />
      </div>
      <div className="flex justify-end">
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? '…' : 'Melden'}</button>
      </div>
      <p className="text-[11px] text-ink-tertiary">Legt einen Ausfall „Gemeldet" an und benachrichtigt Physio/Admin. Keine Diagnose nötig.</p>
    </form>
  )
}
