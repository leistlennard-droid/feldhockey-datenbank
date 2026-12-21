'use client'

import { useEffect, useState } from 'react'
import { EXERCISE_PARTS, EXERCISE_CATEGORIES } from '@/lib/labels'
import { SessionBuilder, type LibExercise } from '@/components/SessionBuilder'

type Ex = {
  id: string
  title: string
  part: string
  category: string | null
  description: string | null
  minutes: number | null
  tags: string[]
  imageUrl: string | null
}

const empty = { title: '', part: 'Hauptteil', category: '', minutes: '', tags: '', description: '', imageUrl: '' }

// Bild client-seitig verkleinern (max 1200px, JPEG) → kleine Dateien
async function downscale(file: File): Promise<Blob> {
  const dataUrl: string = await new Promise((res, rej) => {
    const r = new FileReader()
    r.onload = () => res(r.result as string)
    r.onerror = rej
    r.readAsDataURL(file)
  })
  const img = await new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image()
    i.onload = () => res(i)
    i.onerror = rej
    i.src = dataUrl
  })
  const max = 1200
  let { width, height } = img
  if (width > max || height > max) {
    const s = max / Math.max(width, height)
    width = Math.round(width * s)
    height = Math.round(height * s)
  }
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  c.getContext('2d')!.drawImage(img, 0, 0, width, height)
  return new Promise<Blob>((res) =>
    c.toBlob((b) => res(b ?? file), 'image/jpeg', 0.82),
  )
}

export function ExerciseLibrary() {
  const [items, setItems] = useState<Ex[]>([])
  const [q, setQ] = useState('')
  const [partF, setPartF] = useState('')
  const [editId, setEditId] = useState<string | null>(null)
  const [f, setF] = useState({ ...empty })
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  // Auswahl für "Trainingseinheit bauen" (Ex-Objekt behalten, auch wenn Filter die Liste ändert)
  const [picked, setPicked] = useState<Map<string, Ex>>(new Map())
  const [building, setBuilding] = useState(false)

  function togglePick(e: Ex) {
    setPicked((cur) => {
      const n = new Map(cur)
      if (n.has(e.id)) n.delete(e.id)
      else n.set(e.id, e)
      return n
    })
  }

  async function onPickImage(file: File | undefined) {
    if (!file) return
    setUploading(true); setErr(null)
    try {
      const blob = await downscale(file)
      const fd = new FormData()
      fd.append('file', new File([blob], 'uebung.jpg', { type: 'image/jpeg' }))
      const r = await fetch('/api/exercises/upload', { method: 'POST', body: fd })
      const j = await r.json()
      if (r.ok) setF((p) => ({ ...p, imageUrl: j.url }))
      else setErr(j.error ?? 'Upload fehlgeschlagen')
    } catch {
      setErr('Bild konnte nicht verarbeitet werden.')
    }
    setUploading(false)
  }

  async function load() {
    const p = new URLSearchParams()
    if (q) p.set('q', q)
    if (partF) p.set('part', partF)
    const r = await fetch(`/api/exercises?${p.toString()}`)
    if (r.ok) setItems(await r.json())
  }
  useEffect(() => {
    const t = setTimeout(load, 200)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, partF])

  function set(k: keyof typeof f, v: string) {
    setF((p) => ({ ...p, [k]: v }))
  }
  function startEdit(e: Ex) {
    setEditId(e.id)
    setF({
      title: e.title,
      part: e.part,
      category: e.category ?? '',
      minutes: e.minutes != null ? String(e.minutes) : '',
      tags: e.tags.join(', '),
      description: e.description ?? '',
      imageUrl: e.imageUrl ?? '',
    })
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setErr(null)
    const payload = {
      title: f.title,
      part: f.part,
      category: f.category || null,
      minutes: f.minutes ? parseInt(f.minutes, 10) : null,
      tags: f.tags.split(',').map((s) => s.trim()).filter(Boolean),
      description: f.description || null,
      imageUrl: f.imageUrl || null,
    }
    const r = await fetch(editId ? `/api/exercises/${editId}` : '/api/exercises', {
      method: editId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    setBusy(false)
    if (r.ok) { setF({ ...empty }); setEditId(null); load() }
    else setErr((await r.json()).error ?? 'Fehler')
  }
  async function del(id: string) {
    if (!confirm('Übung löschen?')) return
    await fetch(`/api/exercises/${id}`, { method: 'DELETE' })
    load()
  }

  return (
    <div className="grid md:grid-cols-3 gap-4">
      <form onSubmit={submit} className="card space-y-2 md:col-span-1">
        <h3 className="section-title">{editId ? 'Übung bearbeiten' : 'Neue Übung'}</h3>
        {err && <p className="text-sm text-danger-text">{err}</p>}
        <div><label className="label">Titel *</label>
          <input className="input" required value={f.title} onChange={(e) => set('title', e.target.value)} /></div>
        <div className="grid grid-cols-2 gap-2">
          <div><label className="label">Teil</label>
            <select className="select" value={f.part} onChange={(e) => set('part', e.target.value)}>
              {EXERCISE_PARTS.map((p) => <option key={p} value={p}>{p}</option>)}
            </select></div>
          <div><label className="label">Kategorie</label>
            <select className="select" value={f.category} onChange={(e) => set('category', e.target.value)}>
              <option value="">—</option>
              {EXERCISE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select></div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div><label className="label">Dauer (Min.)</label>
            <input type="number" min={0} className="input" value={f.minutes} onChange={(e) => set('minutes', e.target.value)} /></div>
          <div><label className="label">Tags (Komma)</label>
            <input className="input" placeholder="Pressing, U16" value={f.tags} onChange={(e) => set('tags', e.target.value)} /></div>
        </div>
        <div><label className="label">Beschreibung</label>
          <textarea className="textarea" rows={4} value={f.description} onChange={(e) => set('description', e.target.value)} /></div>
        <div>
          <label className="label">Bild / Skizze</label>
          {f.imageUrl ? (
            <div className="space-y-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={f.imageUrl} alt="" className="max-h-40 rounded border border-border-tertiary" />
              <button type="button" className="btn text-xs" onClick={() => set('imageUrl', '')}>Bild entfernen</button>
            </div>
          ) : (
            <input
              type="file"
              accept="image/*"
              className="input"
              disabled={uploading}
              onChange={(e) => onPickImage(e.target.files?.[0])}
            />
          )}
          {uploading && <p className="text-xs text-ink-secondary mt-1">Lade Bild hoch…</p>}
        </div>
        <div className="flex gap-2 justify-end">
          {editId && <button type="button" className="btn" onClick={() => { setEditId(null); setF({ ...empty }) }}>Abbrechen</button>}
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? '…' : editId ? 'Speichern' : 'Anlegen'}</button>
        </div>
      </form>

      <div className="card md:col-span-2">
        <div className="flex flex-wrap gap-2 mb-3">
          <input className="input max-w-[240px]" placeholder="Übung suchen…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="select max-w-[160px]" value={partF} onChange={(e) => setPartF(e.target.value)}>
            <option value="">Alle Teile</option>
            {EXERCISE_PARTS.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <span className="text-xs text-ink-secondary ml-auto self-center">{items.length} Übungen</span>
        </div>

        {picked.size > 0 && (
          <div className="flex items-center justify-between gap-2 mb-3 rounded-md border border-accent/40 bg-accent-bg px-3 py-2">
            <span className="text-sm">{picked.size} Übung(en) ausgewählt</span>
            <div className="flex gap-2">
              <button className="btn text-xs" onClick={() => setPicked(new Map())}>Leeren</button>
              <button className="btn btn-primary text-xs" onClick={() => setBuilding(true)}>
                Trainingseinheit bauen
              </button>
            </div>
          </div>
        )}

        <div className="space-y-2 max-h-[60vh] overflow-auto">
          {items.map((e) => (
            <div
              key={e.id}
              className={`border rounded-md p-2 ${picked.has(e.id) ? 'border-accent bg-accent-bg/40' : 'border-border-tertiary'}`}
            >
              <div className="flex justify-between items-start gap-2">
                <label className="flex items-start gap-2 cursor-pointer min-w-0">
                  <input
                    type="checkbox"
                    className="mt-1 shrink-0"
                    checked={picked.has(e.id)}
                    onChange={() => togglePick(e)}
                  />
                  <span>
                    <span className="font-medium">{e.title}</span>{' '}
                    <span className="pill text-[10px]">{e.part}</span>
                    {e.category && <span className="pill text-[10px] ml-1">{e.category}</span>}
                    {e.minutes != null && <span className="text-xs text-ink-secondary ml-1">· {e.minutes} Min.</span>}
                  </span>
                </label>
                <div className="flex gap-1 shrink-0">
                  <button className="btn text-xs" onClick={() => startEdit(e)}>Bearbeiten</button>
                  <button className="btn text-xs" onClick={() => del(e.id)}>×</button>
                </div>
              </div>
              {e.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={e.imageUrl} alt="" className="mt-2 max-h-28 w-auto rounded border border-border-tertiary" />
              )}
              {e.description && <div className="text-sm text-ink-secondary mt-1 whitespace-pre-wrap">{e.description}</div>}
              {e.tags.length > 0 && (
                <div className="flex gap-1 flex-wrap mt-1">{e.tags.map((t) => <span key={t} className="pill text-[10px]">{t}</span>)}</div>
              )}
            </div>
          ))}
          {items.length === 0 && <p className="text-sm text-ink-secondary">Keine Übungen — links eine anlegen.</p>}
        </div>
      </div>

      {building && (
        <SessionBuilder
          exercises={[...picked.values()].map((e): LibExercise => ({
            id: e.id,
            title: e.title,
            part: e.part,
            description: e.description,
            minutes: e.minutes,
            imageUrl: e.imageUrl,
          }))}
          onClose={() => setBuilding(false)}
        />
      )}
    </div>
  )
}
