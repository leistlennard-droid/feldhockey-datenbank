'use client'

import { useState } from 'react'
import { useAction } from '@/lib/useAction'
import { RowMenu } from '@/components/RowMenu'
import type { Participation } from '@/lib/survey'

type Row = {
  id: string; name: string; firstName: string; status: Participation; statusLabel: string
  newForParents: string[] // eigene Fragen, die das Elternformular noch nicht abdeckt
  minor: boolean; guardian: string | null; locked: boolean; push: boolean; url: string | null
}
const PILL: Partial<Record<Participation, string>> = { ACTIVE: 'pill-success', WAITING: 'pill-warn', GUARDIAN: 'pill-warn' }

export function SurveyPlayers({ teamId, rows }: { teamId: string; rows: Row[] }) {
  const { busy, error, setError, run } = useAction()
  const [copied, setCopied] = useState<string | null>(null)
  const missing = rows.filter((r) => !r.url).length
  const act = (r: Row, body: Record<string, unknown>) => run(`/api/surveys/players/${r.id}`, 'POST', body)

  async function copy(r: Row) {
    try {
      await navigator.clipboard.writeText(
        `Hallo ${r.firstName}, hier ist dein persönlicher Link für die Fragebögen. Bitte gib ihn nicht weiter: ${r.url}`,
      )
      setCopied(r.id)
      setTimeout(() => setCopied((c) => (c === r.id ? null : c)), 2000)
    } catch {
      setError(`Kopieren nicht möglich. Der Link von ${r.name}: ${r.url}`)
    }
  }

  return (
    <div className="card">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
        <div>
          <h2 className="section-title mb-0.5">Spieler &amp; Links</h2>
          <p className="text-sm text-ink-secondary max-w-xl">
            Jeder bekommt einen eigenen Link. Schick ihn nur an die Person selbst, denn er öffnet ihre Antworten.
            Unter 18 braucht es zusätzlich das unterschriebene Elternformular.
          </p>
        </div>
        <div className="flex gap-2">
          <a className="btn text-xs" href={`/befinden/elternformular?team=${teamId}`}>Elternformular</a>
          {missing > 0 && (
            <button type="button" className="btn btn-primary text-xs" disabled={busy} onClick={() => run(`/api/surveys/teams/${teamId}`, 'POST')}>
              {missing} {missing === 1 ? 'Link' : 'Links'} anlegen
            </button>
          )}
        </div>
      </div>
      {error && <p role="alert" className="text-sm text-danger-text mb-2 break-all">{error}</p>}
      {rows.length === 0 && <p className="text-sm text-ink-secondary">Im Kader ist noch niemand.</p>}
      <ul className="divide-y divide-border-tertiary">
        {rows.map((r) => (
          <li key={r.id} className="py-2.5 flex flex-wrap items-center gap-x-3 gap-y-2">
            <div className="flex-1 min-w-[10rem]">
              <div className="text-sm font-medium">{r.name}{r.minor && <span className="text-xs font-normal text-ink-tertiary"> · unter 18</span>}</div>
              {r.status === 'ACTIVE' && <div className="text-xs text-ink-tertiary">{r.push ? 'Erinnerung an' : 'keine Erinnerung eingerichtet'}</div>}
            </div>
            {r.minor && r.url && r.status !== 'DECLINED' && (
              <label className="chip-toggle" title={r.guardian ? `Abgehakt am ${r.guardian}` : 'Abhaken, sobald das unterschriebene Formular vorliegt'}>
                <input type="checkbox" checked={!!r.guardian} disabled={busy}
                  onChange={(e) => act(r, { action: 'guardian', confirmed: e.target.checked })} />
                Elternformular liegt vor
              </label>
            )}
            {r.minor && r.newForParents.length > 0 && r.status === 'ACTIVE' && (
              <button type="button" className="btn text-xs" disabled={busy} title={r.newForParents.join('\n')}
                onClick={() => {
                  if (confirm(`Haben die Eltern von ${r.name} auch diesen Fragen zugestimmt?\n\n${r.newForParents.join('\n')}`)) act(r, { action: 'guardianQuestions' })
                }}>
                Eltern: {r.newForParents.length} neue {r.newForParents.length === 1 ? 'Frage' : 'Fragen'}
              </button>
            )}
            <span className={`pill ${PILL[r.status] ?? ''}`}>{r.statusLabel}</span>
            {r.url && !r.locked && <button type="button" className="btn text-xs w-32" onClick={() => copy(r)}>{copied === r.id ? '✓ Kopiert' : 'Link kopieren'}</button>}
            {r.url ? (
              <RowMenu label={`Aktionen für ${r.name}`}>
                <button type="button" className="menu-item" onClick={() => act(r, { action: 'lock', locked: !r.locked })}>{r.locked ? 'Link entsperren' : 'Link sperren'}</button>
                <button type="button" className="menu-item"
                  onClick={() => { if (confirm(`Neuen Link für ${r.name} anlegen? Der alte gilt dann nicht mehr.`)) act(r, { action: 'renew' }) }}>
                  Neuen Link anlegen
                </button>
                {r.status !== 'DECLINED' && (
                  <button type="button" className="menu-item text-danger-text hover:bg-danger-bg"
                    onClick={() => { if (confirm(`Einwilligung von ${r.name} widerrufen? Alle Antworten werden gelöscht, das lässt sich nicht rückgängig machen.`)) act(r, { action: 'withdraw' }) }}>
                    Einwilligung widerrufen
                  </button>
                )}
              </RowMenu>
            ) : (
              <button type="button" className="btn text-xs" disabled={busy} onClick={() => act(r, { action: 'create' })}>Link anlegen</button>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
