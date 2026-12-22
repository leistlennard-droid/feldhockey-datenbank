'use client'

import { useState } from 'react'

type TeamOption = { id: string; label: string }

// Auswahl, für welche Mannschaften ich an Geburtstage erinnert werde.
// Gespeichert werden die abgewählten, damit neue Mannschaften automatisch dabei sind.
export function BirthdayTeams({ teams, initialMuted }: { teams: TeamOption[]; initialMuted: string[] }) {
  const [muted, setMuted] = useState(initialMuted)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  async function save(next: string[]) {
    const before = muted
    setMuted(next)
    setBusy(true)
    setMsg(null)
    try {
      const r = await fetch('/api/account/birthdays', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mutedTeamIds: next }),
      })
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error)
      setMsg({ ok: true, text: 'Gespeichert.' })
    } catch (e: any) {
      setMuted(before)
      setMsg({ ok: false, text: e?.message || 'Speichern fehlgeschlagen.' })
    }
    setBusy(false)
  }

  const allOn = teams.every((t) => !muted.includes(t.id))

  return (
    <div className="card max-w-md mt-4">
      <h2 className="section-title">Geburtstagserinnerung</h2>
      <p className="text-sm text-ink-secondary mb-3">
        Für diese Mannschaften bekommst du Push und Hinweise im Hub.
      </p>
      <div className="flex flex-wrap gap-2">
        {teams.map((t) => {
          const on = !muted.includes(t.id)
          return (
            <button
              key={t.id}
              type="button"
              className="chip-toggle"
              aria-pressed={on}
              disabled={busy}
              onClick={() => save(on ? [...muted, t.id] : muted.filter((id) => id !== t.id))}
            >
              {on && <span aria-hidden>✓</span>}
              {t.label}
            </button>
          )
        })}
      </div>
      <div className="flex items-center justify-between gap-2 mt-3 min-h-8">
        <button
          type="button"
          className="btn"
          disabled={busy}
          onClick={() => save(allOn ? teams.map((t) => t.id) : [])}
        >
          {allOn ? 'Alle abwählen' : 'Alle auswählen'}
        </button>
        {msg && (
          <span role="status" className={`text-sm ${msg.ok ? 'text-success-text' : 'text-danger-text'}`}>
            {msg.text}
          </span>
        )}
      </div>
    </div>
  )
}
