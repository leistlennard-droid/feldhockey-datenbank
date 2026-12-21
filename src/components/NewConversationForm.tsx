'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

const TOPICS = [
  ['SEASON_REVIEW', 'Saison-Review'],
  ['GAME_ANALYSIS', 'Spielanalyse'],
  ['PERSONAL', 'Persönlich'],
  ['INJURY', 'Verletzung'],
  ['CAREER', 'Karriere'],
  ['TEAM_DYNAMICS', 'Teamdynamik'],
  ['PERFORMANCE', 'Leistung'],
  ['OTHER', 'Sonstiges'],
] as const

const MOODS = [
  ['POSITIVE', 'positiv'],
  ['NEUTRAL', 'neutral'],
  ['TENSE', 'angespannt'],
  ['CRITICAL', 'kritisch'],
] as const

export function NewConversationForm({ playerId, defaultOpen = false }: { playerId: string; defaultOpen?: boolean }) {
  const router = useRouter()
  const [open, setOpen] = useState(defaultOpen)
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [topic, setTopic] = useState('PERSONAL')
  const [mood, setMood] = useState('NEUTRAL')
  const [summary, setSummary] = useState('')
  const [notes, setNotes] = useState('')
  const [agreements, setAgreements] = useState('')
  const [tagsRaw, setTagsRaw] = useState('')
  const [confidential, setConfidential] = useState(false)
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    const tags = tagsRaw.split(',').map((t) => t.trim()).filter(Boolean)
    const res = await fetch('/api/conversations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId, date, topic, mood, summary, notes, agreements, tags, confidential }),
    })
    setBusy(false)
    if (res.ok) {
      setSummary(''); setNotes(''); setAgreements(''); setTagsRaw('')
      setOpen(false)
      router.refresh()
    }
  }

  if (!open) {
    return (
      <button className="btn" onClick={() => setOpen(true)}>+ Gespräch protokollieren</button>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-2 border border-border-tertiary rounded-md p-3 bg-bg-secondary">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div>
          <label className="label">Datum</label>
          <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label className="label">Anlass</label>
          <select className="select" value={topic} onChange={(e) => setTopic(e.target.value)}>
            {TOPICS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div>
          <label className="label">Stimmung</label>
          <select className="select" value={mood} onChange={(e) => setMood(e.target.value)}>
            {MOODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Tags (Komma)</label>
          <input className="input" placeholder="Führung, Schule" value={tagsRaw} onChange={(e) => setTagsRaw(e.target.value)} />
        </div>
      </div>
      <div>
        <label className="label">Kurzfassung *</label>
        <input className="input" required value={summary} onChange={(e) => setSummary(e.target.value)} />
      </div>
      <div>
        <label className="label">Inhalt</label>
        <textarea className="textarea min-h-[320px]" rows={15} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <div>
        <label className="label">Vereinbarungen / nächste Schritte</label>
        <input className="input" value={agreements} onChange={(e) => setAgreements(e.target.value)} />
      </div>
      <label className="flex items-center gap-2 text-xs text-ink-secondary">
        <input type="checkbox" checked={confidential} onChange={(e) => setConfidential(e.target.checked)} />
        vertraulich (nur Trainerstab)
      </label>
      <div className="flex gap-2 justify-end">
        <button type="button" className="btn" onClick={() => setOpen(false)}>Abbrechen</button>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? '…' : 'Speichern'}</button>
      </div>
    </form>
  )
}
