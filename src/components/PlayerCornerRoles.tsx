'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { CORNER_SIDE_LABEL, type CornerJobView, type CornerRoleView, type CornerSideKey } from '@/lib/corner'

const RANKS = [1, 2, 3] as const

export function PlayerCornerRoles({
  playerId,
  jobs,
  roles,
  editable,
}: {
  playerId: string
  jobs: CornerJobView[]
  roles: CornerRoleView[]
  editable: boolean
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [busyJob, setBusyJob] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  // lokaler Stand, damit Klicks sofort sichtbar sind
  const [rankByJob, setRankByJob] = useState<Record<string, number>>(
    Object.fromEntries(roles.map((r) => [r.jobId, r.rank])),
  )

  async function setRank(jobId: string, rank: number | null) {
    const prev = rankByJob[jobId]
    setBusyJob(jobId)
    setError(null)
    setRankByJob((m) => {
      const next = { ...m }
      if (rank == null) delete next[jobId]
      else next[jobId] = rank
      return next
    })
    const res = await fetch(`/api/players/${playerId}/corner-roles`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobId, rank }),
    })
    setBusyJob(null)
    if (res.ok) router.refresh()
    else {
      setRankByJob((m) => {
        const next = { ...m }
        if (prev) next[jobId] = prev
        else delete next[jobId]
        return next
      })
      setError((await res.json().catch(() => ({}))).error ?? 'Fehler beim Speichern')
    }
  }

  const sides: CornerSideKey[] = ['OFFENSE', 'DEFENSE']

  return (
    <div className="text-xs">
      <div className="grid sm:grid-cols-2 gap-x-6 gap-y-1">
        {sides.map((side) => {
          const mine = jobs.filter((j) => j.side === side && rankByJob[j.id])
          return (
            <div key={side}>
              <span className="text-ink-tertiary">Eckenjob {CORNER_SIDE_LABEL[side].toLowerCase()}: </span>
              {mine.length === 0 ? (
                <span className="text-ink-tertiary">—</span>
              ) : (
                mine.map((j, i) => (
                  <span key={j.id}>
                    {i > 0 && ', '}
                    {j.name} <span className="text-ink-tertiary">({rankByJob[j.id]})</span>
                  </span>
                ))
              )}
            </div>
          )
        })}
      </div>

      {editable && (
        <button type="button" className="text-accent hover:underline mt-1" onClick={() => setOpen((o) => !o)}>
          {open ? 'Ecken-Jobs schließen' : 'Ecken-Jobs bearbeiten'}
        </button>
      )}

      {open && editable && (
        <div className="mt-2 border border-border-tertiary rounded-md p-3 bg-bg-secondary">
          {error && <p className="text-danger-text mb-2">{error}</p>}
          <div className="grid sm:grid-cols-2 gap-4">
            {sides.map((side) => (
              <div key={side}>
                <div className="text-ink-secondary mb-1">{CORNER_SIDE_LABEL[side]}</div>
                <div className="space-y-1">
                  {jobs
                    .filter((j) => j.side === side)
                    .map((j) => {
                      const cur = rankByJob[j.id]
                      return (
                        <div key={j.id} className="flex items-center justify-between gap-2">
                          <span className={cur ? 'text-ink-primary' : 'text-ink-secondary'}>{j.name}</span>
                          <div className="flex gap-0.5">
                            <button
                              type="button"
                              disabled={busyJob === j.id}
                              onClick={() => setRank(j.id, null)}
                              className={`w-7 h-6 rounded border border-border-tertiary ${!cur ? 'bg-bg-primary text-ink-primary' : 'text-ink-tertiary'}`}
                              title="kein Job"
                            >
                              —
                            </button>
                            {RANKS.map((r) => (
                              <button
                                key={r}
                                type="button"
                                disabled={busyJob === j.id}
                                onClick={() => setRank(j.id, r)}
                                className={`w-7 h-6 rounded border ${cur === r ? 'bg-accent-bg text-accent border-accent font-medium' : 'border-border-tertiary text-ink-secondary'}`}
                                title={`Rang ${r}`}
                              >
                                {r}
                              </button>
                            ))}
                          </div>
                        </div>
                      )
                    })}
                </div>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-ink-tertiary mt-2">
            Rang 1 = erste Wahl. Wird sofort gespeichert. Jobs und Mindestbesetzung pflegst du im Modul Wechselplan.
          </p>
        </div>
      )}
    </div>
  )
}
