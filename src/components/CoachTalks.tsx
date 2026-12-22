'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { AGREEMENT_OWNERS, COACH_TALK_KINDS, agreementOwnerLabel, coachTalkKindLabel, formatDate } from '@/lib/labels'
import { DeleteEntryButton } from '@/components/DeleteEntryButton'

export type TalkRow = {
  id: string
  date: string // yyyy-mm-dd
  kind: string
  participants: string | null
  summary: string
  authorName: string
  agreements: { id: string; text: string; owner: string; status: string }[]
}

type Draft = { text: string; owner: string; dueDate: string }
const EMPTY: Draft = { text: '', owner: 'BOTH', dueDate: '' }

function TalkForm({ targetId, today, initial, onDone }: { targetId: string; today: string; initial?: TalkRow; onDone: () => void }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [date, setDate] = useState(initial?.date ?? today)
  const [kind, setKind] = useState(initial?.kind ?? '')
  const [participants, setParticipants] = useState(initial?.participants ?? '')
  const [summary, setSummary] = useState(initial?.summary ?? '')
  const [drafts, setDrafts] = useState<Draft[]>([])

  const setDraft = (i: number, patch: Partial<Draft>) =>
    setDrafts((l) => l.map((d, j) => (j === i ? { ...d, ...patch } : d)))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const base = { date, kind, participants: participants || null, summary }
    const res = await fetch(initial ? `/api/coach-talks/${initial.id}` : `/api/scouting/${targetId}/talks`, {
      method: initial ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        initial
          ? base
          : { ...base, agreements: drafts.filter((d) => d.text.trim()).map((d) => ({ ...d, dueDate: d.dueDate || null })) },
      ),
    })
    setBusy(false)
    if (res.ok) {
      router.refresh()
      onDone()
    } else setError((await res.json().catch(() => ({}))).error ?? 'Fehler beim Speichern')
  }

  return (
    <form onSubmit={submit} className="space-y-2 border border-border-tertiary rounded-md p-3 bg-bg-secondary mb-3">
      {error && <p className="text-sm text-danger-text">{error}</p>}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div>
          <label className="label">Datum *</label>
          <input type="date" className="input" required value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label className="label">Art *</label>
          <select className="select" required value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="" disabled>— wählen —</option>
            {COACH_TALK_KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label className="label">Weitere Teilnehmende</label>
        <input className="input" placeholder="optional" value={participants} onChange={(e) => setParticipants(e.target.value)} />
      </div>
      <div>
        <label className="label">Protokoll *</label>
        <textarea className="textarea" rows={5} required placeholder="Themen, Standpunkte, Ergebnis" value={summary} onChange={(e) => setSummary(e.target.value)} />
      </div>
      {!initial && (
        <div className="space-y-2">
          <div className="label mb-0">Vereinbarungen aus dem Gespräch</div>
          {drafts.map((d, i) => (
            <div key={i} className="rounded-md border border-border-tertiary bg-bg-primary p-2 space-y-2">
              <input className="input" aria-label="Vereinbarung" placeholder="Was wurde vereinbart?" value={d.text} onChange={(e) => setDraft(i, { text: e.target.value })} />
              <div className="flex flex-wrap gap-2 items-center">
                <select className="select w-auto" aria-label="Wer kümmert sich" value={d.owner} onChange={(e) => setDraft(i, { owner: e.target.value })}>
                  {AGREEMENT_OWNERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
                <input type="date" className="input w-auto" aria-label="Frist" value={d.dueDate} onChange={(e) => setDraft(i, { dueDate: e.target.value })} />
                <button type="button" className="btn btn-ghost text-xs ml-auto" onClick={() => setDrafts((l) => l.filter((_, j) => j !== i))}>Entfernen</button>
              </div>
            </div>
          ))}
          <button type="button" className="btn text-xs" onClick={() => setDrafts((l) => [...l, { ...EMPTY }])}>+ Vereinbarung</button>
        </div>
      )}
      <div className="flex gap-2 justify-end">
        <button type="button" className="btn" onClick={onDone}>Abbrechen</button>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? '…' : 'Gespräch speichern'}</button>
      </div>
    </form>
  )
}

// Gesprächsprotokolle mit Trainer/in: neueste zuerst, Formular nur bei Bedarf
export function CoachTalks({ targetId, talks, today, editable }: { targetId: string; talks: TalkRow[]; today: string; editable: boolean }) {
  const [open, setOpen] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-3">
        <h3 className="section-title mb-0">Gespräche</h3>
        {editable && !open && (
          <button type="button" className="btn btn-primary text-xs" onClick={() => setOpen(true)}>+ Gespräch</button>
        )}
      </div>
      {open && <TalkForm targetId={targetId} today={today} onDone={() => setOpen(false)} />}
      {talks.map((t) =>
        editId === t.id ? (
          <TalkForm key={t.id} targetId={targetId} today={today} initial={t} onDone={() => setEditId(null)} />
        ) : (
          <div key={t.id} className="py-3 border-b border-border-tertiary last:border-0">
            <div className="flex flex-wrap items-baseline gap-x-2 text-sm">
              <span className="font-medium">{coachTalkKindLabel(t.kind)}</span>
              <span className="text-xs text-ink-secondary">
                {formatDate(t.date)} · {t.authorName}{t.participants && ` · mit ${t.participants}`}
              </span>
            </div>
            <p className="text-sm mt-1 whitespace-pre-wrap break-words">{t.summary}</p>
            {t.agreements.length > 0 && (
              <ul className="mt-2 space-y-1 text-xs text-ink-secondary">
                {t.agreements.map((a) => (
                  <li key={a.id} className={a.status === 'OPEN' ? '' : 'line-through text-ink-tertiary'}>
                    Vereinbart: {a.text} ({agreementOwnerLabel(a.owner)})
                  </li>
                ))}
              </ul>
            )}
            {editable && (
              <div className="flex gap-3 mt-2">
                <button type="button" className="text-xs text-ink-tertiary hover:text-ink-primary" onClick={() => setEditId(t.id)}>Bearbeiten</button>
                <DeleteEntryButton
                  url={`/api/coach-talks/${t.id}`}
                  className="text-xs text-ink-tertiary hover:text-danger-text"
                  confirmText="Dieses Gesprächsprotokoll wirklich löschen? Vereinbarungen daraus bleiben erhalten."
                />
              </div>
            )}
          </div>
        ),
      )}
      {talks.length === 0 && !open && <p className="text-sm text-ink-secondary">Noch kein Gespräch protokolliert.</p>}
    </div>
  )
}
