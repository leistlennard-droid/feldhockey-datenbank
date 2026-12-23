'use client'

import { useMemo, useState } from 'react'
import { DeleteEntryButton } from '@/components/DeleteEntryButton'
import { TrainingUnitForm, type EditableUnit, type UnitBlock } from '@/components/TrainingUnitForm'
import { TrainingCalendar, type SKeyDate } from '@/components/TrainingCalendar'

export type SUnit = {
  id: string
  dateISO: string
  dateLabel: string
  week: string
  focus: string
  content: string
  load: number | null
  phaseId: string | null
  phaseLabel: string | null
  na: number | null
  notes: string
  blocks: UnitBlock[]
  cancelled?: boolean
}

export function TrainingUnits({
  planId,
  phases,
  units,
  keyDates = [],
}: {
  planId: string
  phases: { id: string; name: string }[]
  units: SUnit[]
  keyDates?: SKeyDate[]
}) {
  const [edit, setEdit] = useState<EditableUnit | null>(null)
  const [creating, setCreating] = useState(false)
  const [newDate, setNewDate] = useState<string | undefined>(undefined)
  const [view, setView] = useState<'list' | 'cal'>('list')

  const toEditable = (u: SUnit): EditableUnit => ({
    id: u.id,
    dateISO: u.dateISO,
    focus: u.focus,
    load: u.load,
    phaseId: u.phaseId,
    content: u.content,
    notes: u.notes,
    blocks: u.blocks,
  })

  const groups = useMemo(() => {
    const m = new Map<string, SUnit[]>()
    for (const u of units) {
      if (!m.has(u.week)) m.set(u.week, [])
      m.get(u.week)!.push(u)
    }
    return [...m.entries()]
  }, [units])

  function openNew(dateISO?: string) {
    setNewDate(dateISO)
    setCreating(true)
  }

  return (
    <div className="card mt-4">
      <div className="flex items-center justify-between mb-2 gap-2">
        <h3 className="section-title mb-0">Trainingseinheiten</h3>
        <div className="flex gap-1">
          <div className="flex rounded-md border border-border-tertiary overflow-hidden text-xs">
            <button
              className={`px-2 py-1 ${view === 'list' ? 'bg-accent text-white' : 'hover:bg-bg-secondary'}`}
              onClick={() => setView('list')}
            >Liste</button>
            <button
              className={`px-2 py-1 ${view === 'cal' ? 'bg-accent text-white' : 'hover:bg-bg-secondary'}`}
              onClick={() => setView('cal')}
            >Kalender</button>
          </div>
          <button className="btn btn-primary" onClick={() => openNew()}>+ Einzelne Einheit</button>
        </div>
      </div>

      {units.length === 0 && (
        <p className="text-sm text-ink-secondary">
          Noch keine Einheiten — „+ Einzelne Einheit" anlegen oder oben „Woche ausrollen".
        </p>
      )}

      {view === 'cal' && (
        <TrainingCalendar
          units={units}
          keyDates={keyDates}
          onEdit={(u) => setEdit(toEditable(u))}
          onNew={(d) => openNew(d)}
        />
      )}

      {view === 'list' && groups.map(([wk, list]) => (
        <div key={wk} className="mb-3">
          <div className="text-xs font-medium text-ink-secondary mb-1">{wk}</div>
          <div className="overflow-x-auto -mx-4 px-4">
            <table className="table-list min-w-[720px]">
              <thead>
                <tr>
                  <th>Datum</th><th>Einheit</th><th>Schwerpunkt</th><th>Phase</th>
                  <th className="text-right">Last</th><th className="text-right">Blöcke</th>
                  <th className="text-right">n. verf.</th><th></th>
                </tr>
              </thead>
              <tbody>
                {list.map((u) => (
                  <tr key={u.id}>
                    <td className="whitespace-nowrap">{u.dateLabel}</td>
                    <td className="font-medium">{u.focus || '—'}{u.cancelled && <span className="pill pill-warn ml-2">fällt aus</span>}</td>
                    <td className="text-ink-secondary">{u.content || '—'}</td>
                    <td className="text-ink-secondary text-xs">{u.phaseLabel ?? '—'}</td>
                    <td className="text-right">{u.load ?? '—'}</td>
                    <td className="text-right">{u.blocks.length || '—'}</td>
                    <td className="text-right">
                      {u.na == null ? '—' : u.na > 0
                        ? <span className="pill pill-warn">{u.na}</span>
                        : <span className="text-ink-tertiary">0</span>}
                    </td>
                    <td className="text-right whitespace-nowrap">
                      <button
                        className="btn text-xs mr-1"
                        onClick={() =>
                          setEdit({
                            id: u.id,
                            dateISO: u.dateISO,
                            focus: u.focus,
                            load: u.load,
                            phaseId: u.phaseId,
                            content: u.content,
                            notes: u.notes,
                            blocks: u.blocks,
                          })
                        }
                      >
                        Bearbeiten
                      </button>
                      <a
                        href={`/training/unit/${u.id}/print`}
                        target="_blank"
                        rel="noreferrer"
                        className="btn text-xs mr-1"
                        title="Einzelne Einheit als PDF/Druck (mit Bildern)"
                      >
                        PDF
                      </a>
                      <DeleteEntryButton url={`/api/training-units/${u.id}`} label="×" confirmText="Einheit löschen?" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}

      {creating && (
        <TrainingUnitForm
          planId={planId}
          phases={phases}
          defaultDate={newDate}
          onClose={() => { setCreating(false); setNewDate(undefined) }}
        />
      )}
      {edit && (
        <TrainingUnitForm planId={planId} phases={phases} unit={edit} onClose={() => setEdit(null)} />
      )}
    </div>
  )
}
