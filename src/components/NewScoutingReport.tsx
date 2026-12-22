'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { COACH_CATEGORIES, COACH_OCCASIONS, SCOUTING_CATEGORIES, SCOUTING_RECOMMENDATIONS } from '@/lib/labels'

export function NewScoutingReport({ targetId, staff = false }: { targetId: string; staff?: boolean }) {
  const categories: readonly (readonly [string, string])[] = staff ? COACH_CATEGORIES : SCOUTING_CATEGORIES
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [context, setContext] = useState('')
  const [occasion, setOccasion] = useState('')
  const [scores, setScores] = useState<Record<string, string>>({})
  const [recommendation, setRecommendation] = useState('')
  const [notes, setNotes] = useState('')
  const [strengths, setStrengths] = useState('')
  const [weaknesses, setWeaknesses] = useState('')

  const provided = categories
    .map(([k]) => parseInt(scores[k] ?? '', 10))
    .filter((n) => Number.isFinite(n))
  const avg =
    provided.length > 0
      ? (provided.reduce((s, v) => s + v, 0) / provided.length).toFixed(1)
      : '—'

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const num = (k: string) => {
      const n = parseInt(scores[k] ?? '', 10)
      return Number.isFinite(n) ? n : null
    }
    const res = await fetch(`/api/scouting/${targetId}/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        date,
        context,
        ...Object.fromEntries(categories.map(([k]) => [k, num(k)])),
        ...(staff ? { occasion: occasion || null } : {}),
        recommendation: recommendation || null,
        notes,
        strengths: strengths || null,
        weaknesses: weaknesses || null,
      }),
    })
    setBusy(false)
    if (res.ok) {
      setContext(''); setOccasion(''); setScores({}); setRecommendation(''); setNotes('')
      setStrengths(''); setWeaknesses(''); setOpen(false)
      router.refresh()
    } else {
      setError((await res.json()).error ?? 'Fehler beim Speichern')
    }
  }

  if (!open) {
    return <button className="btn" onClick={() => setOpen(true)}>{staff ? '+ Bericht hinzufügen' : '+ Report hinzufügen'}</button>
  }

  return (
    <form onSubmit={submit} className="w-full space-y-2 border border-border-tertiary rounded-md p-3 bg-bg-secondary mt-2">
      {error && <p className="text-sm text-danger-text">{error}</p>}
      <div className={`grid gap-2 ${staff ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2'}`}>
        {staff && (
          <div>
            <label className="label">Anlass *</label>
            <select className="select" required value={occasion} onChange={(e) => setOccasion(e.target.value)}>
              <option value="" disabled>— wählen —</option>
              {COACH_OCCASIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
        )}
        <div>
          <label className="label">Datum</label>
          <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className={staff ? 'col-span-2 sm:col-span-1' : ''}>
          <label className="label">{staff ? 'Details *' : 'Anlass / Kontext *'}</label>
          <input className="input" required placeholder={staff ? 'Training wU16, Telefonat …' : 'DM U16 vs. SV West'} value={context} onChange={(e) => setContext(e.target.value)} />
        </div>
      </div>

      <div className="text-xs font-medium mt-1">Bewertungsraster (1–10) · Ø {avg}</div>
      <div className={`grid grid-cols-2 gap-2 items-end ${staff ? 'sm:grid-cols-4' : 'sm:grid-cols-5'}`}>
        {categories.map(([k, l]) => (
          <div key={k}>
            <label className="label">{l}</label>
            <input
              type="number" min={1} max={10} inputMode="numeric"
              className="input text-center"
              value={scores[k] ?? ''}
              onChange={(e) => setScores((p) => ({ ...p, [k]: e.target.value }))}
            />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div>
          <label className="label">Empfehlung</label>
          <select className="select" value={recommendation} onChange={(e) => setRecommendation(e.target.value)}>
            <option value="">— keine —</option>
            {SCOUTING_RECOMMENDATIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Stärken</label>
          <input className="input" value={strengths} onChange={(e) => setStrengths(e.target.value)} />
        </div>
        <div>
          <label className="label">{staff ? 'Risiken / offene Fragen' : 'Entwicklungsfelder'}</label>
          <input className="input" value={weaknesses} onChange={(e) => setWeaknesses(e.target.value)} />
        </div>
      </div>
      <div>
        <label className="label">Notizen</label>
        <textarea className="textarea" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <div className="flex gap-2 justify-end">
        <button type="button" className="btn" onClick={() => setOpen(false)}>Abbrechen</button>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? '…' : staff ? 'Bericht speichern' : 'Report speichern'}</button>
      </div>
    </form>
  )
}
