'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AGREEMENT_OWNERS, agreementOwnerLabel, formatDate } from '@/lib/labels'
import { RowMenu } from '@/components/RowMenu'

export type AgreementRow = {
  id: string
  text: string
  owner: string
  dueDate: string | null // yyyy-mm-dd
  status: string
  closedAt: string | null
  person?: { id: string; name: string } // nur in der Gesamtübersicht
}

function AgreementForm({ url, method, initial, onDone }: { url: string; method: 'POST' | 'PATCH'; initial?: AgreementRow; onDone: () => void }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [f, setF] = useState({ text: initial?.text ?? '', owner: initial?.owner ?? 'BOTH', dueDate: initial?.dueDate ?? '' })

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...f, dueDate: f.dueDate || null }),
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
      <div>
        <label className="label">Vereinbarung *</label>
        <textarea className="textarea" rows={2} required value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label">Wer kümmert sich?</label>
          <select className="select" value={f.owner} onChange={(e) => setF({ ...f, owner: e.target.value })}>
            {AGREEMENT_OWNERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Frist</label>
          <input type="date" className="input" value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} />
        </div>
      </div>
      <div className="flex gap-2 justify-end">
        <button type="button" className="btn" onClick={onDone}>Abbrechen</button>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? '…' : 'Vereinbarung speichern'}</button>
      </div>
    </form>
  )
}

// Vereinbarungen: offene nach Frist, erledigte eingeklappt. Ohne targetId
// (Gesamtübersicht) nur abhaken und bearbeiten, nicht anlegen.
export function CoachAgreements({ targetId, rows, today, editable }: { targetId?: string; rows: AgreementRow[]; today: string; editable: boolean }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const active = rows.filter((r) => r.status === 'OPEN')
  const closed = rows.filter((r) => r.status !== 'OPEN')

  async function call(id: string, init: RequestInit) {
    setError(null)
    const res = await fetch(`/api/coach-agreements/${id}`, { headers: { 'Content-Type': 'application/json' }, ...init })
    if (res.ok) router.refresh()
    else setError((await res.json().catch(() => ({}))).error ?? 'Das hat nicht geklappt.')
  }
  const setStatus = (id: string, status: string) => call(id, { method: 'PATCH', body: JSON.stringify({ status }) })

  const line = (r: AgreementRow) => {
    if (editId === r.id) {
      return <AgreementForm key={r.id} url={`/api/coach-agreements/${r.id}`} method="PATCH" initial={r} onDone={() => setEditId(null)} />
    }
    const isOpen = r.status === 'OPEN'
    const overdue = isOpen && !!r.dueDate && r.dueDate < today
    return (
      <div key={r.id} className="flex items-start gap-3 py-2.5 border-b border-border-tertiary last:border-0">
        <input
          type="checkbox"
          className="mt-1 w-4 h-4 shrink-0"
          aria-label={`Erledigt: ${r.text}`}
          checked={r.status === 'DONE'}
          disabled={!editable}
          onChange={(e) => setStatus(r.id, e.target.checked ? 'DONE' : 'OPEN')}
        />
        <div className="min-w-0 flex-1">
          <div className={`text-sm whitespace-pre-wrap break-words ${isOpen ? '' : 'text-ink-tertiary line-through'}`}>{r.text}</div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-secondary mt-0.5">
            {r.person && <Link href={`/trainer/${r.person.id}`} className="font-medium hover:underline">{r.person.name}</Link>}
            <span>{agreementOwnerLabel(r.owner)}</span>
            {isOpen && r.dueDate && (
              <span className={overdue ? 'pill pill-danger' : ''}>{overdue ? 'überfällig seit' : 'bis'} {formatDate(r.dueDate)}</span>
            )}
            {!isOpen && <span>{r.status === 'DONE' ? 'erledigt' : 'hinfällig'}{r.closedAt && ` am ${formatDate(r.closedAt)}`}</span>}
          </div>
        </div>
        {editable && (
          <RowMenu label="Aktionen für Vereinbarung">
            <button type="button" className="menu-item" onClick={() => setEditId(r.id)}>Bearbeiten</button>
            {isOpen ? (
              <button type="button" className="menu-item" onClick={() => setStatus(r.id, 'DROPPED')}>Hinfällig</button>
            ) : (
              <button type="button" className="menu-item" onClick={() => setStatus(r.id, 'OPEN')}>Wieder öffnen</button>
            )}
            <div className="menu-sep" />
            <button
              type="button"
              className="menu-item text-danger-text hover:bg-danger-bg"
              onClick={() => confirm('Diese Vereinbarung wirklich löschen?') && call(r.id, { method: 'DELETE' })}
            >
              Löschen
            </button>
          </RowMenu>
        )}
      </div>
    )
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-3">
        <h3 className="section-title mb-0">Vereinbarungen</h3>
        {targetId && editable && !open && (
          <button type="button" className="btn btn-primary text-xs" onClick={() => setOpen(true)}>+ Vereinbarung</button>
        )}
      </div>
      {error && <p className="text-sm text-danger-text mb-2">{error}</p>}
      {open && targetId && <AgreementForm url={`/api/scouting/${targetId}/agreements`} method="POST" onDone={() => setOpen(false)} />}
      {active.map(line)}
      {active.length === 0 && !open && <p className="text-sm text-ink-secondary">Keine offenen Vereinbarungen.</p>}
      {closed.length > 0 && (
        <details className="mt-3">
          <summary className="text-xs text-ink-secondary cursor-pointer">Abgeschlossen ({closed.length})</summary>
          {closed.map(line)}
        </details>
      )}
    </div>
  )
}
