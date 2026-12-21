'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export function PlayerAttentionAction({
  playerId,
  playerName,
  needsAttention,
  attentionNote,
  variant = 'icon',
}: {
  playerId: string
  playerName: string
  needsAttention: boolean
  attentionNote: string | null
  variant?: 'icon' | 'button'
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState(attentionNote ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function launch(e: React.MouseEvent) {
    e.stopPropagation()
    setNote(attentionNote ?? '')
    setError(null)
    setOpen(true)
  }
  function close() {
    setOpen(false)
    setError(null)
  }

  async function save(active: boolean) {
    setBusy(true)
    setError(null)
    const res = await fetch(`/api/players/${playerId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        needsAttention: active,
        attentionNote: active ? (note.trim() || null) : null,
      }),
    })
    setBusy(false)
    if (res.ok) {
      setOpen(false)
      router.refresh()
    } else {
      setError((await res.json()).error ?? 'Fehler beim Speichern')
    }
  }

  return (
    <>
      {variant === 'button' ? (
        <button
          className={`btn ${needsAttention ? 'text-danger-text' : ''}`}
          onClick={launch}
        >
          {needsAttention ? '🚩 Markierung bearbeiten' : '⚑ Markieren'}
        </button>
      ) : (
        <button
          className="text-base leading-none px-1 hover:scale-110 transition-transform"
          title={needsAttention ? `Zu klären: ${attentionNote ?? '—'}` : 'Als „zu klären" markieren'}
          aria-label="Markierung"
          onClick={launch}
        >
          {needsAttention ? '🚩' : <span className="text-ink-tertiary">⚑</span>}
        </button>
      )}

      {open && (
        <div
          className="fixed inset-0 z-[60] bg-black/30 backdrop-blur-[2px] flex items-start justify-center p-4 overflow-y-auto"
          onClick={(e) => { e.stopPropagation(); close() }}
        >
          <div className="card w-full max-w-md mt-24" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="section-title mb-0">Markierung — {playerName}</h3>
              <button className="btn" onClick={close}>Schließen</button>
            </div>

            {error && <p className="text-sm text-danger-text mb-2">{error}</p>}

            <p className="text-xs text-ink-secondary mb-2">
              Markiere die Spielerin, wenn etwas Wichtiges zu klären ist oder ansteht.
              Sie wird dann im Kader rot hervorgehoben.
            </p>
            <label className="label">Worum geht es? (kurze Notiz)</label>
            <textarea
              className="textarea"
              rows={3}
              placeholder="z.B. Wechselwunsch klären, Attest fehlt, Elterngespräch offen"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              autoFocus
            />
            <div className="flex gap-2 justify-between mt-3">
              {needsAttention ? (
                <button className="btn" disabled={busy} onClick={() => save(false)}>
                  Markierung entfernen
                </button>
              ) : <span />}
              <button className="btn btn-primary" disabled={busy} onClick={() => save(true)}>
                {busy ? '…' : needsAttention ? 'Notiz speichern' : 'Markieren'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
