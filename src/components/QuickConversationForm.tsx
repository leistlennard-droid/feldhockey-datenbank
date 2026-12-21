'use client'

import { useMemo, useState } from 'react'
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

export type PlayerOption = { id: string; name: string; team: string }

export function QuickConversationForm({ players }: { players: PlayerOption[] }) {
  const router = useRouter()
  const [playerId, setPlayerId] = useState('')
  const [playerQuery, setPlayerQuery] = useState('')
  const [listOpen, setListOpen] = useState(false)
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [topic, setTopic] = useState('PERSONAL')
  const [mood, setMood] = useState('NEUTRAL')
  const [summary, setSummary] = useState('')
  const [notes, setNotes] = useState('')
  const [agreements, setAgreements] = useState('')
  const [tagsRaw, setTagsRaw] = useState('')
  const [confidential, setConfidential] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [okMsg, setOkMsg] = useState<string | null>(null)

  const matches = useMemo(() => {
    const q = playerQuery.trim().toLowerCase()
    const base = q
      ? players.filter((p) => `${p.name} ${p.team}`.toLowerCase().includes(q))
      : players
    return base.slice(0, 8)
  }, [players, playerQuery])

  function pick(p: PlayerOption) {
    setPlayerId(p.id)
    setPlayerQuery(p.name)
    setListOpen(false)
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!playerId) {
      setError('Bitte eine Spielerin aus der Liste wählen.')
      return
    }
    setBusy(true)
    setError(null)
    setOkMsg(null)
    const tags = tagsRaw.split(',').map((t) => t.trim()).filter(Boolean)
    const res = await fetch('/api/conversations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId, date, topic, mood, summary, notes, agreements, tags, confidential }),
    })
    setBusy(false)
    if (res.ok) {
      const who = players.find((p) => p.id === playerId)?.name ?? 'Spielerin'
      setOkMsg(`Gespräch für ${who} gespeichert.`)
      // Spielerin & Datum bleiben, Inhaltsfelder leeren → schnelle Folge-Einträge
      setSummary(''); setNotes(''); setAgreements(''); setTagsRaw(''); setConfidential(false)
      router.refresh()
    } else {
      setError((await res.json()).error ?? 'Fehler beim Speichern')
    }
  }

  if (players.length === 0) {
    return (
      <p className="text-sm text-ink-secondary">
        Keine Spielerinnen im gewählten Team. Lege zuerst eine Spielerin an oder wechsle das Team.
      </p>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      {error && <p className="text-sm text-danger-text">{error}</p>}
      {okMsg && <p className="text-sm text-success-text">{okMsg}</p>}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
        <div className="md:col-span-2">
          <label className="label">Spielerin *</label>
          <div className="relative">
            <input
              className="input"
              placeholder="Spielerin suchen…"
              value={playerQuery}
              autoComplete="off"
              onChange={(e) => {
                setPlayerQuery(e.target.value)
                setPlayerId('')
                setListOpen(true)
              }}
              onFocus={() => setListOpen(true)}
              onBlur={() => setTimeout(() => setListOpen(false), 150)}
            />
            {playerId && (
              <span className="absolute right-2 top-1/2 -translate-y-1/2 text-success text-sm">✓</span>
            )}
            {listOpen && (
              <ul className="absolute z-10 mt-1 w-full max-h-56 overflow-auto rounded-md border border-border-tertiary bg-bg-primary shadow-lg">
                {matches.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      className="w-full text-left px-3 py-1.5 text-sm hover:bg-bg-secondary"
                      onMouseDown={() => pick(p)}
                    >
                      {p.name} <span className="text-ink-secondary">· {p.team}</span>
                    </button>
                  </li>
                ))}
                {matches.length === 0 && (
                  <li className="px-3 py-1.5 text-sm text-ink-secondary">Keine Treffer</li>
                )}
              </ul>
            )}
          </div>
        </div>
        <div>
          <label className="label">Datum</label>
          <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div>
          <label className="label">Anlass</label>
          <select className="select" value={topic} onChange={(e) => setTopic(e.target.value)}>
            {TOPICS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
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
        <textarea className="textarea" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <div>
        <label className="label">Vereinbarungen / nächste Schritte</label>
        <input className="input" value={agreements} onChange={(e) => setAgreements(e.target.value)} />
      </div>

      <label className="flex items-center gap-2 text-xs text-ink-secondary">
        <input type="checkbox" checked={confidential} onChange={(e) => setConfidential(e.target.checked)} />
        vertraulich (nur Trainerstab)
      </label>

      <div className="flex justify-end">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? '…' : 'Gespräch speichern'}
        </button>
      </div>
    </form>
  )
}
