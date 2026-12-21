'use client'

import { useEffect, useRef, useState } from 'react'
import { formatDate } from '@/lib/labels'

type Note = {
  id: string
  authorName: string
  authorRole: string
  body: string
  createdAt: string
}
type Staff = { id: string; name: string; role: string }

const roleShort: Record<string, string> = { ADMIN: 'Admin', COACH: 'Trainer', PHYSIO: 'Physio', VIEWER: 'Lesen' }

export function NotesThread({
  entityType,
  entityId,
  teamId = null,
  title = 'Trainer-Notizen',
  compact = false,
}: {
  entityType: 'PLAYER' | 'LINEUP' | 'UNIT' | 'SCOUT' | 'GENERAL'
  entityId: string
  teamId?: string | null
  title?: string
  compact?: boolean
}) {
  const [notes, setNotes] = useState<Note[]>([])
  const [staff, setStaff] = useState<Staff[]>([])
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [forbidden, setForbidden] = useState(false)
  // @-Autovervollständigung
  const [mention, setMention] = useState<{ query: string; at: number } | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  async function load() {
    const r = await fetch(`/api/notes?entityType=${entityType}&entityId=${encodeURIComponent(entityId)}`)
    if (r.status === 403) { setForbidden(true); return }
    if (r.ok) setNotes(await r.json())
  }
  useEffect(() => { load() }, [entityType, entityId]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    fetch('/api/staff').then((r) => (r.ok ? r.json() : [])).then(setStaff).catch(() => {})
  }, [])

  function detectMention(value: string, caret: number) {
    const before = value.slice(0, caret)
    const m = before.match(/(?:^|\s)@([\wäöüÄÖÜß.-]*)$/)
    if (!m) { setMention(null); return }
    setMention({ query: m[1].toLowerCase(), at: caret - m[1].length - 1 })
  }
  function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const v = e.target.value
    setBody(v)
    detectMention(v, e.target.selectionStart ?? v.length)
  }
  function pickMention(name: string) {
    if (!mention) return
    const caret = inputRef.current?.selectionStart ?? body.length
    const next = body.slice(0, mention.at) + '@' + name + ' ' + body.slice(caret)
    setBody(next)
    setMention(null)
    requestAnimationFrame(() => {
      const pos = mention.at + name.length + 2
      inputRef.current?.focus()
      inputRef.current?.setSelectionRange(pos, pos)
    })
  }

  const matches = mention
    ? staff.filter((s) => s.name.toLowerCase().includes(mention.query)).slice(0, 6)
    : []

  async function post() {
    const b = body.trim()
    if (!b) return
    setBusy(true); setErr(null)
    const r = await fetch('/api/notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entityType, entityId, teamId, body: b }),
    })
    setBusy(false)
    if (r.ok) { setBody(''); setMention(null); load() }
    else setErr((await r.json().catch(() => ({}))).error ?? 'Fehler')
  }
  async function del(id: string) {
    if (!confirm('Notiz löschen?')) return
    await fetch(`/api/notes/${id}`, { method: 'DELETE' })
    load()
  }

  if (forbidden) return null

  return (
    <div className={compact ? '' : 'card'}>
      {!compact && <h3 className="section-title">{title}</h3>}
      {err && <p className="text-sm text-danger-text mb-1">{err}</p>}
      <div className="space-y-1.5 mb-2 max-h-64 overflow-auto">
        {notes.map((n) => (
          <div key={n.id} className="text-sm border-b border-border-tertiary last:border-0 pb-1.5 last:pb-0 group">
            <div className="flex justify-between items-start gap-2">
              <div>
                <span className="text-xs text-ink-tertiary">{formatDate(n.createdAt)} · {n.authorName}</span>
                <div className="whitespace-pre-wrap">{n.body}</div>
              </div>
              <button className="text-xs text-ink-tertiary hover:text-danger opacity-0 group-hover:opacity-100" onClick={() => del(n.id)}>×</button>
            </div>
          </div>
        ))}
        {notes.length === 0 && <p className="text-sm text-ink-secondary">Noch keine Notizen.</p>}
      </div>
      <div className="relative flex gap-1">
        <div className="relative flex-1">
          <input
            ref={inputRef}
            className="input w-full"
            placeholder="Notiz… (@ erwähnt jemanden)"
            value={body}
            onChange={onChange}
            onKeyDown={(e) => {
              if (mention && matches.length > 0 && (e.key === 'Enter' || e.key === 'Tab')) {
                e.preventDefault()
                pickMention(matches[0].name)
                return
              }
              if (e.key === 'Escape') setMention(null)
              else if (e.key === 'Enter') post()
            }}
            onBlur={() => setTimeout(() => setMention(null), 150)}
          />
          {mention && matches.length > 0 && (
            <ul className="absolute z-20 bottom-full mb-1 w-56 max-h-52 overflow-auto rounded-md border border-border-tertiary bg-bg-primary shadow-lg">
              {matches.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    className="w-full text-left px-3 py-1.5 text-sm hover:bg-bg-secondary"
                    onMouseDown={(e) => { e.preventDefault(); pickMention(s.name) }}
                  >
                    {s.name} <span className="text-ink-tertiary text-xs">· {roleShort[s.role] ?? s.role}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <button className="btn btn-primary" disabled={busy} onClick={post}>{busy ? '…' : 'Senden'}</button>
      </div>
    </div>
  )
}
