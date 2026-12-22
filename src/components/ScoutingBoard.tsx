'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { coachRoleLabel } from '@/lib/labels'
import { ScoutingTable, type ScoutingRow } from '@/components/ScoutingTable'

const COLUMNS = [
  ['OBSERVING', 'Beobachten'],
  ['CONTACT', 'Kontakt'],
  ['TALKING', 'Gespräch'],
  ['OFFER_MADE', 'Angebot'],
  ['SIGNED', 'Verpflichtet'],
] as const

const VIEW_KEY = 'hub.scoutingView'

// Scouting als Liste (Big Board) oder als Pipeline-Board zum Verschieben
export function ScoutingViews({ rows, showTeam, canEdit = true, staff = false }: { rows: ScoutingRow[]; showTeam: boolean; canEdit?: boolean; staff?: boolean }) {
  const [view, setView] = useState<'list' | 'board'>('list')
  useEffect(() => {
    const v = localStorage.getItem(VIEW_KEY)
    if (v === 'board' || v === 'list') setView(v)
  }, [])
  function choose(v: 'list' | 'board') {
    setView(v)
    localStorage.setItem(VIEW_KEY, v)
  }
  return (
    <div>
      <div className="inline-flex rounded-lg border border-border-tertiary p-0.5 mb-3 text-sm" role="tablist">
        {(['list', 'board'] as const).map((v) => (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={view === v}
            className={`px-3 py-1 rounded-md ${view === v ? 'bg-bg-secondary font-medium text-ink-primary' : 'text-ink-secondary'}`}
            onClick={() => choose(v)}
          >
            {v === 'list' ? 'Liste' : 'Pipeline'}
          </button>
        ))}
      </div>
      {view === 'list' ? <ScoutingTable rows={rows} showTeam={showTeam} staff={staff} /> : <ScoutingBoard rows={rows} showTeam={showTeam} canEdit={canEdit} staff={staff} />}
    </div>
  )
}

function ScoutingBoard({ rows, showTeam, canEdit, staff }: { rows: ScoutingRow[]; showTeam: boolean; canEdit: boolean; staff: boolean }) {
  const router = useRouter()
  const [local, setLocal] = useState(rows)
  const [over, setOver] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => setLocal(rows), [rows])

  const hidden = local.filter((r) => r.status === 'REJECTED' || r.status === 'ARCHIVED').length

  async function move(id: string, status: string) {
    const before = local
    setLocal((l) => l.map((r) => (r.id === id ? { ...r, status } : r)))
    setErr(null)
    const res = await fetch(`/api/scouting/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    if (!res.ok) {
      setLocal(before)
      setErr((await res.json().catch(() => ({}))).error ?? 'Status konnte nicht geändert werden.')
    } else router.refresh()
  }

  return (
    <div>
      {err && <p className="text-sm text-danger-text mb-2">{err}</p>}
      <div className="flex gap-3 overflow-x-auto pb-2 -mx-4 px-4 snap-x lg:grid lg:grid-cols-5 lg:mx-0 lg:px-0 lg:overflow-visible">
        {COLUMNS.map(([status, label], ci) => {
          const items = local.filter((r) => r.status === status).sort((a, b) => a.boardRank - b.boardRank)
          return (
            <div
              key={status}
              data-column={status}
              className={`snap-start shrink-0 w-64 lg:w-auto rounded-xl p-2 transition ${over === status ? 'bg-accent-bg' : 'bg-bg-secondary/60'}`}
              onDragOver={(e) => { if (!canEdit) return; e.preventDefault(); setOver(status) }}
              onDragLeave={() => setOver((o) => (o === status ? null : o))}
              onDrop={(e) => {
                e.preventDefault()
                setOver(null)
                const id = e.dataTransfer.getData('text/plain')
                if (id && local.find((r) => r.id === id)?.status !== status) move(id, status)
              }}
            >
              <div className="flex items-center justify-between px-1 mb-2">
                <span className="text-sm font-medium">{label}</span>
                <span className="text-xs text-ink-tertiary">{items.length}</span>
              </div>
              <div className="space-y-2 min-h-[3rem]">
                {items.map((r) => (
                  <div
                    key={r.id}
                    draggable={canEdit}
                    onDragStart={(e) => e.dataTransfer.setData('text/plain', r.id)}
                    className={`rounded-lg bg-bg-primary border border-border-tertiary p-2.5 text-sm shadow-sm ${canEdit ? 'cursor-grab active:cursor-grabbing' : ''}`}
                  >
                    <Link href={`/${staff ? 'trainer' : 'scouting'}/${r.id}`} className="font-medium hover:underline">{r.name}</Link>
                    <div className="text-xs text-ink-secondary">
                      {staff && `${coachRoleLabel(r.coachRole)} · `}{r.currentClub}{r.age != null && ` · ${r.age} J.`}
                    </div>
                    <div className="flex items-center justify-between mt-1.5 text-xs text-ink-tertiary">
                      <span>
                        {r.avgRating != null ? `Ø ${r.avgRating.toFixed(1)}` : staff ? 'kein Bericht' : 'kein Report'}
                        {showTeam && r.team ? ` · ${r.team.split(' · ')[0]}` : ''}
                      </span>
                      <span className="flex gap-0.5">
                        {canEdit && ci > 0 && (
                          <button type="button" className="icon-btn w-6 h-6" aria-label={`nach ${COLUMNS[ci - 1][1]}`} onClick={() => move(r.id, COLUMNS[ci - 1][0])}>‹</button>
                        )}
                        {canEdit && ci < COLUMNS.length - 1 && (
                          <button type="button" className="icon-btn w-6 h-6" aria-label={`nach ${COLUMNS[ci + 1][1]}`} onClick={() => move(r.id, COLUMNS[ci + 1][0])}>›</button>
                        )}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>
      {hidden > 0 && (
        <p className="text-xs text-ink-tertiary mt-2">{hidden} abgelehnt oder archiviert, nur in der Liste sichtbar.</p>
      )}
    </div>
  )
}
