'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export type LibExercise = {
  id: string
  title: string
  part: string
  description: string | null
  minutes: number | null
  imageUrl: string | null
}

type Block = {
  part: string
  title: string
  desc: string
  minutes: number | null
  imageUrl: string | null
}

const PART_ORDER = ['Aufwärmen', 'Hauptteil', 'Ausklang', 'Sonstiges']

export function SessionBuilder({
  exercises,
  onClose,
}: {
  exercises: LibExercise[]
  onClose: () => void
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [notes, setNotes] = useState('')
  const [blocks, setBlocks] = useState<Block[]>(() =>
    [...exercises]
      .sort((a, b) => PART_ORDER.indexOf(a.part) - PART_ORDER.indexOf(b.part))
      .map((e) => ({
        part: e.part,
        title: e.title,
        desc: e.description ?? '',
        minutes: e.minutes ?? null,
        imageUrl: e.imageUrl ?? null,
      })),
  )

  const totalMin = blocks.reduce((s, b) => s + (b.minutes ?? 0), 0)

  function move(i: number, dir: -1 | 1) {
    setBlocks((b) => {
      const j = i + dir
      if (j < 0 || j >= b.length) return b
      const n = [...b]
      ;[n[i], n[j]] = [n[j], n[i]]
      return n
    })
  }
  function remove(i: number) {
    setBlocks((b) => b.filter((_, idx) => idx !== i))
  }

  async function create() {
    if (blocks.length === 0) { setError('Mindestens eine Übung nötig.'); return }
    setBusy(true); setError(null)
    const res = await fetch('/api/training-units', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        seasonPlanId: null,
        date,
        focus: title || 'Trainingseinheit',
        load: totalMin > 0 ? Math.min(10, Math.round(totalMin / 12)) : null,
        content: null,
        notes: notes || null,
        blocks,
      }),
    })
    setBusy(false)
    if (res.ok) {
      const j = await res.json()
      // direkt zur Druck-/Versand-Ansicht der neuen Einheit
      router.push(`/training/unit/${j.id}/print`)
    } else {
      setError((await res.json().catch(() => ({}))).error ?? 'Fehler beim Erstellen')
    }
  }

  return (
    <div className="fixed inset-0 z-[60] bg-black/30 backdrop-blur-[2px] overflow-y-auto p-2 sm:p-4" onClick={onClose}>
      <div className="card max-w-2xl mx-auto my-4 space-y-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="section-title mb-0">Trainingseinheit zusammenbauen</h3>
          <button className="btn" onClick={onClose}>Schließen</button>
        </div>
        {error && <p className="text-sm text-danger-text">{error}</p>}

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label">Titel / Schwerpunkt</label>
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="z.B. Pressing + Standards" />
          </div>
          <div>
            <label className="label">Datum</label>
            <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium">Übungen ({blocks.length}) · {totalMin} Min.</span>
          </div>
          <div className="space-y-2">
            {blocks.map((b, i) => (
              <div key={i} className="border border-border-tertiary rounded-md p-2 flex gap-2 items-start">
                {b.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={b.imageUrl} alt="" className="w-14 h-14 object-cover rounded shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="text-sm">
                    <span className="pill text-[10px]">{b.part}</span>{' '}
                    <span className="font-medium">{b.title}</span>
                    {b.minutes != null && <span className="text-xs text-ink-secondary ml-1">· {b.minutes} Min.</span>}
                  </div>
                  {b.desc && <div className="text-xs text-ink-secondary mt-0.5 whitespace-pre-wrap">{b.desc}</div>}
                </div>
                <div className="flex flex-col gap-1 shrink-0">
                  <button type="button" className="btn text-xs py-0.5" title="nach oben" onClick={() => move(i, -1)}>↑</button>
                  <button type="button" className="btn text-xs py-0.5" title="nach unten" onClick={() => move(i, 1)}>↓</button>
                  <button type="button" className="btn text-xs py-0.5" title="entfernen" onClick={() => remove(i)}>×</button>
                </div>
              </div>
            ))}
            {blocks.length === 0 && <p className="text-sm text-ink-secondary">Keine Übungen — Auswahl leer.</p>}
          </div>
        </div>

        <div>
          <label className="label">Notizen</label>
          <textarea className="textarea" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>

        <div className="flex justify-end gap-2">
          <button className="btn" onClick={onClose}>Abbrechen</button>
          <button className="btn btn-primary" disabled={busy} onClick={create}>
            {busy ? '…' : 'Erstellen & als PDF öffnen'}
          </button>
        </div>
        <p className="text-[11px] text-ink-tertiary">
          Nach dem Erstellen öffnet sich die Druck-/Versand-Ansicht — dort „Drucken / PDF" →
          als PDF sichern und z.B. über Spond/Mail verschicken.
        </p>
      </div>
    </div>
  )
}
