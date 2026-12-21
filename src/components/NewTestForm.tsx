'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ATHLETIC_TESTS, ATHLETIC_UNITS } from '@/lib/labels'

export function NewTestForm({ playerId, defaultOpen = false }: { playerId: string; defaultOpen?: boolean }) {
  const router = useRouter()
  const [open, setOpen] = useState(defaultOpen)
  const [type, setType] = useState(ATHLETIC_TESTS[0].type)
  const [value, setValue] = useState('')
  const [value2, setValue2] = useState('')
  const [unit, setUnit] = useState(ATHLETIC_TESTS[0].unit)
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const v2 = parseFloat(value2.trim().replace(',', '.'))
    const res = await fetch('/api/athletic-tests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerId,
        testType: type,
        value: parseFloat(value.trim().replace(',', '.')),
        value2: Number.isFinite(v2) ? v2 : null,
        unit,
        testedAt: date,
      }),
    })
    setBusy(false)
    if (res.ok) {
      setValue('')
      setValue2('')
      setOpen(false)
      router.refresh()
    } else {
      setError((await res.json()).error ?? 'Fehler beim Speichern')
    }
  }

  if (!open) {
    return <button className="btn" onClick={() => setOpen(true)}>+ Test hinzufügen</button>
  }

  return (
    <form onSubmit={submit} className="space-y-2 border border-border-tertiary rounded-md p-3 bg-bg-secondary">
      {error && <p className="text-sm text-danger-text">{error}</p>}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label">Test</label>
          <select
            className="select"
            value={type}
            onChange={(e) => { setType(e.target.value); setUnit(ATHLETIC_UNITS[e.target.value] ?? '') }}
          >
            {ATHLETIC_TESTS.map((t) => <option key={t.type} value={t.type}>{t.label}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Datum</label>
          <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div>
          <label className="label">Versuch 1 *</label>
          <input type="number" step="0.01" inputMode="decimal" className="input" value={value} onChange={(e) => setValue(e.target.value)} required />
        </div>
        <div>
          <label className="label">Versuch 2 (optional)</label>
          <input type="number" step="0.01" inputMode="decimal" className="input" value={value2} onChange={(e) => setValue2(e.target.value)} />
        </div>
        <div>
          <label className="label">Einheit</label>
          <input type="text" className="input" value={unit} onChange={(e) => setUnit(e.target.value)} />
        </div>
      </div>
      <p className="text-[11px] text-ink-tertiary">
        Gespeichert wird automatisch der bessere Versuch (je nach Test kleiner bzw. größer);
        beide Werte stehen in den Notizen.
      </p>
      <div className="flex gap-2 justify-end">
        <button type="button" className="btn" onClick={() => setOpen(false)}>Abbrechen</button>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? '…' : 'Speichern'}</button>
      </div>
    </form>
  )
}
