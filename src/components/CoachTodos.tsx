'use client'

import { useEffect, useState } from 'react'
import { formatDate, daysUntil } from '@/lib/labels'

type Todo = {
  id: string
  title: string
  done: boolean
  assigneeName: string | null
  dueDate: string | null
  createdByName: string
}
type StaffOpt = { id: string; name: string }

export function CoachTodos({ staff }: { staff: StaffOpt[] }) {
  const [open, setOpen] = useState<Todo[]>([])
  const [done, setDone] = useState<Todo[]>([])
  const [title, setTitle] = useState('')
  const [assignee, setAssignee] = useState('')
  const [due, setDue] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [forbidden, setForbidden] = useState(false)
  const [showDone, setShowDone] = useState(false)

  async function load() {
    const r = await fetch('/api/todos')
    if (r.status === 403) { setForbidden(true); return }
    if (r.ok) { const j = await r.json(); setOpen(j.open); setDone(j.done) }
  }
  useEffect(() => { load() }, [])

  async function add(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    setBusy(true); setErr(null)
    const r = await fetch('/api/todos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, assigneeId: assignee || null, dueDate: due || null }),
    })
    setBusy(false)
    if (r.ok) { setTitle(''); setAssignee(''); setDue(''); load() }
    else setErr((await r.json().catch(() => ({}))).error ?? 'Fehler')
  }
  async function toggle(t: Todo) {
    await fetch(`/api/todos/${t.id}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ done: !t.done }),
    })
    load()
  }
  async function del(id: string) {
    await fetch(`/api/todos/${id}`, { method: 'DELETE' })
    load()
  }

  if (forbidden) return null

  const dueClass = (d: string | null) => {
    if (!d) return 'text-ink-tertiary'
    const n = daysUntil(d)
    return n < 0 ? 'text-danger' : n <= 2 ? 'text-warn-text' : 'text-ink-secondary'
  }

  return (
    <div className="card">
      <h3 className="section-title">Aufgaben</h3>
      {err && <p className="text-sm text-danger-text mb-1">{err}</p>}

      <form onSubmit={add} className="mb-3">
        <div className="flex gap-2">
          <input className="input" placeholder="Neue Aufgabe…" value={title} onChange={(e) => setTitle(e.target.value)} />
          <button type="submit" className="btn btn-primary h-10" disabled={busy || !title.trim()}>{busy ? '…' : 'Hinzufügen'}</button>
        </div>
        {/* Zuständig + Frist erst zeigen, wenn eine Aufgabe getippt wird */}
        {title.trim() && (
          <div className="grid grid-cols-2 gap-2 mt-2">
            <select className="select" value={assignee} onChange={(e) => setAssignee(e.target.value)} aria-label="Zuständig">
              <option value="">Zuständig: niemand</option>
              {staff.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
            <input type="date" className="input" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Frist" />
          </div>
        )}
      </form>

      <div className="space-y-1.5">
        {open.map((t) => (
          <div key={t.id} className="flex items-start gap-2 text-sm group">
            <input type="checkbox" className="mt-1" checked={t.done} onChange={() => toggle(t)} />
            <div className="flex-1">
              <div>{t.title}</div>
              <div className="text-xs">
                {t.assigneeName && <span className="text-ink-secondary">{t.assigneeName}</span>}
                {t.dueDate && <span className={`ml-1 ${dueClass(t.dueDate)}`}>· bis {formatDate(t.dueDate)}</span>}
              </div>
            </div>
            <button className="text-xs text-ink-tertiary hover:text-danger opacity-0 group-hover:opacity-100" onClick={() => del(t.id)}>×</button>
          </div>
        ))}
        {open.length === 0 && <p className="text-sm text-ink-tertiary">Keine offenen Aufgaben.</p>}
      </div>

      {done.length > 0 && (
        <div className="mt-2 pt-2 border-t border-border-tertiary">
          <button className="text-xs text-ink-secondary hover:underline" onClick={() => setShowDone((s) => !s)}>
            {showDone ? 'Erledigte ausblenden' : `Erledigte anzeigen (${done.length})`}
          </button>
          {showDone && (
            <div className="space-y-1 mt-1">
              {done.map((t) => (
                <div key={t.id} className="flex items-center gap-2 text-sm text-ink-tertiary line-through">
                  <input type="checkbox" checked readOnly onClick={() => toggle(t)} />
                  <span className="flex-1">{t.title}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
