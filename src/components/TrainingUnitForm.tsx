'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export type UnitBlock = {
  part: string
  title: string
  desc: string
  minutes: number | null
  imageUrl?: string | null
}
export type EditableUnit = {
  id: string
  dateISO: string
  focus: string
  load: number | null
  phaseId: string | null
  content: string
  notes: string
  blocks: UnitBlock[]
}

const PARTS = ['Aufwärmen', 'Hauptteil', 'Ausklang', 'Sonstiges']

export function TrainingUnitForm({
  planId,
  phases,
  unit,
  defaultDate,
  onClose,
}: {
  planId: string
  phases: { id: string; name: string }[]
  unit?: EditableUnit
  defaultDate?: string
  onClose: () => void
}) {
  const router = useRouter()
  const isEdit = !!unit
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [date, setDate] = useState(
    unit?.dateISO ?? defaultDate ?? new Date().toISOString().slice(0, 10),
  )
  const [focus, setFocus] = useState(unit?.focus ?? '')
  const [load, setLoad] = useState(unit?.load != null ? String(unit.load) : '')
  const [phaseId, setPhaseId] = useState(unit?.phaseId ?? '')
  const [content, setContent] = useState(unit?.content ?? '')
  const [notes, setNotes] = useState(unit?.notes ?? '')
  const [blocks, setBlocks] = useState<UnitBlock[]>(unit?.blocks ?? [])
  const [libOpen, setLibOpen] = useState(false)
  const [lib, setLib] = useState<
    { id: string; title: string; part: string; description: string | null; minutes: number | null; imageUrl?: string | null }[]
  >([])
  const [libQ, setLibQ] = useState('')

  async function loadLib() {
    const r = await fetch(`/api/exercises?q=${encodeURIComponent(libQ)}`)
    if (r.ok) setLib(await r.json())
  }
  function addFromExercise(x: {
    title: string
    part: string
    description: string | null
    minutes: number | null
    imageUrl?: string | null
  }) {
    setBlocks((b) => [
      ...b,
      {
        part: x.part || 'Hauptteil',
        title: x.title,
        desc: x.description ?? '',
        minutes: x.minutes ?? null,
        imageUrl: x.imageUrl ?? null,
      },
    ])
  }
  async function saveBlockToLib(b: UnitBlock) {
    const r = await fetch('/api/exercises', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: b.title || 'Übung',
        part: b.part,
        description: b.desc || null,
        minutes: b.minutes,
        tags: [],
      }),
    })
    if (r.ok) { setError(null); if (libOpen) loadLib() }
    else setError('Übung konnte nicht gespeichert werden.')
  }

  function setBlock(i: number, k: keyof UnitBlock, v: string) {
    setBlocks((b) =>
      b.map((x, idx) =>
        idx === i ? { ...x, [k]: k === 'minutes' ? (v === '' ? null : Number(v)) : v } : x,
      ),
    )
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const payload = {
      seasonPlanId: planId,
      date,
      focus: focus || null,
      load: load === '' ? null : parseInt(load, 10),
      phaseId: phaseId || null,
      content: content || null,
      notes: notes || null,
      blocks: blocks.filter((b) => b.title.trim() || b.desc.trim()),
    }
    const res = await fetch(
      isEdit ? `/api/training-units/${unit!.id}` : '/api/training-units',
      {
        method: isEdit ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
    )
    setBusy(false)
    if (res.ok) {
      router.refresh()
      onClose()
    } else {
      setError((await res.json()).error ?? 'Fehler beim Speichern')
    }
  }

  return (
    <div className="fixed inset-0 z-[60] bg-black/30 backdrop-blur-[2px] overflow-y-auto p-2 sm:p-4" onClick={onClose}>
      <form
        onSubmit={submit}
        className="card max-w-2xl mx-auto my-4 space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="section-title mb-0">
            {isEdit ? 'Einheit bearbeiten' : 'Einzelne Einheit anlegen'}
          </h3>
          <button type="button" className="btn" onClick={onClose}>Schließen</button>
        </div>
        {error && <p className="text-sm text-danger-text">{error}</p>}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          <div>
            <label className="label">Datum *</label>
            <input type="date" className="input" required value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <label className="label">Einheit</label>
            <input className="input" placeholder="z.B. Athletik" value={focus} onChange={(e) => setFocus(e.target.value)} />
          </div>
          <div>
            <label className="label">Last (1–10)</label>
            <input type="number" min={0} max={10} className="input" value={load} onChange={(e) => setLoad(e.target.value)} />
          </div>
          <div>
            <label className="label">Phase</label>
            <select className="select" value={phaseId} onChange={(e) => setPhaseId(e.target.value)}>
              <option value="">— keine —</option>
              {phases.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
        </div>

        <div>
          <label className="label">Kurzbeschreibung / Schwerpunkt</label>
          <input className="input" value={content} onChange={(e) => setContent(e.target.value)} placeholder="z.B. Pressing-Auslösung + Standards" />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium">Inhalt (Blöcke)</span>
            <div className="flex gap-1">
              <button
                type="button"
                className="btn text-xs"
                onClick={() => { setLibOpen((o) => !o); if (!libOpen) loadLib() }}
              >
                Aus Bibliothek
              </button>
              <button
                type="button"
                className="btn text-xs"
                onClick={() => setBlocks((b) => [...b, { part: 'Hauptteil', title: '', desc: '', minutes: null }])}
              >
                + Block
              </button>
            </div>
          </div>

          {libOpen && (
            <div className="border border-border-tertiary rounded-md p-2 mb-2 bg-bg-secondary">
              <div className="flex gap-2 mb-2">
                <input
                  className="input text-sm" placeholder="Übung suchen…"
                  value={libQ}
                  onChange={(e) => { setLibQ(e.target.value) }}
                  onKeyUp={(e) => { if (e.key === 'Enter') { e.preventDefault(); loadLib() } }}
                />
                <button type="button" className="btn text-xs" onClick={loadLib}>Suchen</button>
              </div>
              <div className="max-h-44 overflow-auto space-y-1">
                {lib.map((x) => (
                  <button
                    key={x.id}
                    type="button"
                    className="w-full text-left text-sm px-2 py-1 rounded hover:bg-bg-primary flex items-center gap-2"
                    onClick={() => addFromExercise(x)}
                  >
                    {x.imageUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={x.imageUrl} alt="" className="w-8 h-8 object-cover rounded shrink-0" />
                    )}
                    <span>
                      <span className="font-medium">{x.title}</span>{' '}
                      <span className="text-ink-secondary text-xs">· {x.part}{x.minutes != null ? ` · ${x.minutes} Min.` : ''}</span>
                    </span>
                  </button>
                ))}
                {lib.length === 0 && <p className="text-xs text-ink-secondary px-2 py-1">Keine Übungen gefunden.</p>}
              </div>
            </div>
          )}

          {blocks.length === 0 && (
            <p className="text-xs text-ink-secondary">Noch keine Blöcke — „+ Block" oder „Aus Bibliothek".</p>
          )}
          <div className="space-y-2">
            {blocks.map((b, i) => (
              <div key={i} className="border border-border-tertiary rounded-md p-2 space-y-1">
                <div className="grid grid-cols-3 gap-2">
                  <select className="select" value={b.part} onChange={(e) => setBlock(i, 'part', e.target.value)}>
                    {PARTS.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                  <input className="input" placeholder="Titel (z.B. 4-gg-2)" value={b.title} onChange={(e) => setBlock(i, 'title', e.target.value)} />
                  <input type="number" min={0} className="input" placeholder="Min." value={b.minutes ?? ''} onChange={(e) => setBlock(i, 'minutes', e.target.value)} />
                </div>
                <textarea
                  className="textarea" rows={2} placeholder="Beschreibung / Coaching-Punkte"
                  value={b.desc} onChange={(e) => setBlock(i, 'desc', e.target.value)}
                />
                {b.imageUrl && (
                  <div className="flex items-center gap-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={b.imageUrl} alt="" className="max-h-20 w-auto rounded border border-border-tertiary" />
                    <button type="button" className="btn text-xs" onClick={() => setBlock(i, 'imageUrl', '')}>
                      Bild entfernen
                    </button>
                  </div>
                )}
                <div className="flex justify-end gap-1">
                  <button type="button" className="btn text-xs" onClick={() => saveBlockToLib(b)}>
                    ↳ in Bibliothek
                  </button>
                  <button type="button" className="btn text-xs" onClick={() => setBlocks((x) => x.filter((_, idx) => idx !== i))}>
                    Block entfernen
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <label className="label">Notizen</label>
          <textarea className="textarea" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>

        <div className="flex gap-2 justify-end">
          <button type="button" className="btn" onClick={onClose}>Abbrechen</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? '…' : isEdit ? 'Speichern' : 'Einheit anlegen'}
          </button>
        </div>
      </form>
    </div>
  )
}
