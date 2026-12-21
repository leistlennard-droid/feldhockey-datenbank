'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  formatDate,
  topicLabel,
  moodLabel,
  moodDotClass,
  CONVERSATION_TOPICS,
  CONVERSATION_MOODS,
} from '@/lib/labels'

export type ConversationRow = {
  id: string
  date: string // yyyy-mm-dd
  topic: string
  mood: string
  summary: string
  notes: string | null
  agreements: string | null
  tags: string[]
  confidential: boolean
  ledByName: string | null
  // Optional: Spieler-Kontext für die Team-weite Übersicht
  playerName?: string | null
  playerHref?: string | null
}

type EditState = {
  date: string
  topic: string
  mood: string
  summary: string
  notes: string
  agreements: string
  tagsRaw: string
  confidential: boolean
}

function toEdit(c: ConversationRow): EditState {
  return {
    date: c.date,
    topic: c.topic,
    mood: c.mood,
    summary: c.summary,
    notes: c.notes ?? '',
    agreements: c.agreements ?? '',
    tagsRaw: c.tags.join(', '),
    confidential: c.confidential,
  }
}

export function ConversationList({
  conversations,
  editable = true,
}: {
  conversations: ConversationRow[]
  editable?: boolean
}) {
  const router = useRouter()
  const [openId, setOpenId] = useState<string | null>(null)
  const [editId, setEditId] = useState<string | null>(null)
  const [ef, setEf] = useState<EditState | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function startEdit(c: ConversationRow) {
    setEditId(c.id)
    setEf(toEdit(c))
    setOpenId(c.id)
  }

  async function saveEdit(id: string) {
    if (!ef) return
    setBusy(true)
    setError(null)
    const tags = ef.tagsRaw.split(',').map((t) => t.trim()).filter(Boolean)
    const res = await fetch(`/api/conversations/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        date: ef.date,
        topic: ef.topic,
        mood: ef.mood,
        summary: ef.summary,
        notes: ef.notes || null,
        agreements: ef.agreements || null,
        tags,
        confidential: ef.confidential,
      }),
    })
    setBusy(false)
    if (res.ok) {
      setEditId(null)
      setEf(null)
      router.refresh()
    } else {
      setError((await res.json().catch(() => ({}))).error ?? 'Fehler beim Speichern')
    }
  }

  async function remove(id: string) {
    if (!confirm('Dieses Gespräch löschen?')) return
    const res = await fetch(`/api/conversations/${id}`, { method: 'DELETE' })
    if (res.ok) router.refresh()
  }

  if (conversations.length === 0) {
    return <p className="text-sm text-ink-secondary py-3">Noch keine Gespräche protokolliert.</p>
  }

  return (
    <div className="space-y-2">
      {error && <p className="text-sm text-danger-text">{error}</p>}
      {conversations.map((c) => {
        const expanded = openId === c.id
        const editing = editId === c.id && ef

        if (editing) {
          return (
            <form
              key={c.id}
              onSubmit={(e) => { e.preventDefault(); saveEdit(c.id) }}
              className="space-y-2 border border-border-tertiary rounded-md p-3 bg-bg-secondary"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="label">Datum</label>
                  <input type="date" className="input" value={ef!.date} onChange={(e) => setEf({ ...ef!, date: e.target.value })} />
                </div>
                <div>
                  <label className="label">Anlass</label>
                  <select className="select" value={ef!.topic} onChange={(e) => setEf({ ...ef!, topic: e.target.value })}>
                    {CONVERSATION_TOPICS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="label">Stimmung</label>
                  <select className="select" value={ef!.mood} onChange={(e) => setEf({ ...ef!, mood: e.target.value })}>
                    {CONVERSATION_MOODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Tags (Komma)</label>
                  <input className="input" value={ef!.tagsRaw} onChange={(e) => setEf({ ...ef!, tagsRaw: e.target.value })} />
                </div>
              </div>
              <div>
                <label className="label">Kurzfassung *</label>
                <input className="input" required value={ef!.summary} onChange={(e) => setEf({ ...ef!, summary: e.target.value })} />
              </div>
              <div>
                <label className="label">Inhalt</label>
                <textarea className="textarea min-h-[320px]" rows={15} value={ef!.notes} onChange={(e) => setEf({ ...ef!, notes: e.target.value })} />
              </div>
              <div>
                <label className="label">Vereinbarungen / nächste Schritte</label>
                <input className="input" value={ef!.agreements} onChange={(e) => setEf({ ...ef!, agreements: e.target.value })} />
              </div>
              <label className="flex items-center gap-2 text-xs text-ink-secondary">
                <input type="checkbox" checked={ef!.confidential} onChange={(e) => setEf({ ...ef!, confidential: e.target.checked })} />
                vertraulich (nur Trainerstab)
              </label>
              <div className="flex gap-2 justify-end">
                <button type="button" className="btn" onClick={() => { setEditId(null); setEf(null) }}>Abbrechen</button>
                <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? '…' : 'Speichern'}</button>
              </div>
            </form>
          )
        }

        return (
          <div key={c.id} className="border border-border-tertiary rounded-md overflow-hidden">
            {c.playerName && (
              <div className="px-3 pt-2 -mb-1">
                {c.playerHref
                  ? <Link href={c.playerHref} className="text-sm font-medium text-ink-primary hover:text-accent">{c.playerName}</Link>
                  : <span className="text-sm font-medium">{c.playerName}</span>}
              </div>
            )}
            {/* Kopfzeile — klickbar zum Auf-/Zuklappen */}
            <button
              type="button"
              onClick={() => setOpenId(expanded ? null : c.id)}
              className="w-full text-left px-3 py-2.5 hover:bg-bg-secondary/60 transition-colors flex items-start gap-3"
            >
              <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${moodDotClass[c.mood] ?? 'bg-warn'}`} title={moodLabel(c.mood)} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-[11px] text-ink-secondary">
                  {formatDate(c.date)} · {topicLabel(c.topic)}
                  {c.ledByName && ` · ${c.ledByName}`}
                  {c.confidential && <span className="pill pill-danger text-[10px] py-0">vertraulich</span>}
                </span>
                <span className="block font-medium text-sm truncate">{c.summary}</span>
                {!expanded && c.notes && (
                  <span className="block text-xs text-ink-tertiary truncate mt-0.5">{c.notes}</span>
                )}
              </span>
              <span className={`shrink-0 text-ink-tertiary transition-transform mt-1 ${expanded ? 'rotate-180' : ''}`}>▾</span>
            </button>

            {/* Aufgeklappt — vollständiger Inhalt */}
            {expanded && (
              <div className="px-3 pb-3 pt-1 border-t border-border-tertiary">
                {c.notes && <p className="text-sm text-ink-secondary whitespace-pre-wrap mt-2">{c.notes}</p>}
                {c.agreements && (
                  <p className="text-sm text-accent mt-3">
                    <span className="font-medium">Vereinbarungen:</span> {c.agreements}
                  </p>
                )}
                <div className="mt-3 flex items-center gap-1.5 flex-wrap">
                  <span className="flex items-center gap-1 text-xs text-ink-secondary mr-1">
                    <span className={`w-2 h-2 rounded-full ${moodDotClass[c.mood] ?? 'bg-warn'}`} />
                    {moodLabel(c.mood)}
                  </span>
                  {c.tags.map((t) => <span key={t} className="pill">{t}</span>)}
                </div>
                {editable && (
                  <div className="mt-3 flex gap-2 justify-end">
                    <button className="btn" onClick={() => startEdit(c)}>Bearbeiten</button>
                    <button className="btn" onClick={() => remove(c.id)}>Löschen</button>
                  </div>
                )}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
