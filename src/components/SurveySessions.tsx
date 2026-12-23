'use client'

import { useState } from 'react'
import { useAction } from '@/lib/useAction'
import { RowMenu } from '@/components/RowMenu'
import { dayLabel } from '@/lib/survey'

type Session = {
  kind: 'unit' | 'game'; id: string; day: string; startTime: string | null; endTime: string | null; title: string
  override: boolean | null; active: boolean; cancelled: boolean; auto: boolean
}

export function SurveySessions({ teamId, teamOn, today, sessions }: { teamId: string; teamOn: boolean; today: string; sessions: Session[] }) {
  const { busy, error, run } = useAction()
  const [add, setAdd] = useState(false)
  const [f, setF] = useState({ date: today, startTime: '19:00', endTime: '20:30', focus: '' })
  const [edit, setEdit] = useState<{ id: string; startTime: string; endTime: string } | null>(null)
  const patch = (s: Session, body: Record<string, unknown>) => run(`/api/surveys/sessions/${s.id}`, 'PATCH', { kind: s.kind, ...body })

  return (
    <div className="card">
      <div className="flex items-center justify-between gap-2 mb-1">
        <h2 className="section-title mb-0">Nächste zwei Wochen</h2>
        {!add && <button type="button" className="btn text-xs" onClick={() => setAdd(true)}>+ Extratermin</button>}
      </div>
      <p className="text-sm text-ink-secondary mb-3">
        Der Fragebogen nach dem Training ist für die Mannschaft <b>{teamOn ? 'an' : 'aus'}</b>. Hier stellst du einzelne Termine um.
      </p>
      {error && <p role="alert" className="text-sm text-danger-text mb-2">{error}</p>}
      {add && (
        <form
          className="rounded-lg border border-border-tertiary bg-bg-secondary/50 p-3 mb-3 flex flex-wrap items-end gap-2"
          onSubmit={async (e) => { e.preventDefault(); if (await run('/api/surveys/sessions', 'POST', { teamId, ...f })) setAdd(false) }}
        >
          <label><span className="label">Datum</span><input type="date" required min={today} className="input !w-40" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></label>
          <label><span className="label">Beginn</span><input type="time" required className="input !w-32" value={f.startTime} onChange={(e) => setF({ ...f, startTime: e.target.value })} /></label>
          <label><span className="label">Ende</span><input type="time" required className="input !w-32" value={f.endTime} onChange={(e) => setF({ ...f, endTime: e.target.value })} /></label>
          <label className="flex-1 min-w-[10rem]"><span className="label">Bezeichnung (optional)</span><input className="input" maxLength={100} value={f.focus} onChange={(e) => setF({ ...f, focus: e.target.value })} /></label>
          <button type="submit" className="btn btn-primary" disabled={busy}>Anlegen</button>
          <button type="button" className="btn" onClick={() => setAdd(false)}>Abbrechen</button>
        </form>
      )}
      {sessions.length === 0 && <p className="text-sm text-ink-secondary">Keine Termine. Trage unter „Einstellungen“ feste Trainingszeiten ein oder lege einen Extratermin an.</p>}
      <ul className="divide-y divide-border-tertiary">
        {sessions.map((s) => (
          <li key={s.id} className="py-2.5 flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="w-20 shrink-0 text-sm tabular-nums">{dayLabel(s.day)}</span>
            {edit?.id === s.id ? (
              <form className="flex flex-wrap items-center gap-2 flex-1"
                onSubmit={async (e) => { e.preventDefault(); if (await patch(s, { startTime: edit.startTime, endTime: edit.endTime })) setEdit(null) }}>
                <input type="time" required aria-label="Beginn" className="input !w-32" value={edit.startTime} onChange={(e) => setEdit({ ...edit, startTime: e.target.value })} />
                <input type="time" required aria-label="Ende" className="input !w-32" value={edit.endTime} onChange={(e) => setEdit({ ...edit, endTime: e.target.value })} />
                <button type="submit" className="btn btn-primary text-xs" disabled={busy}>Speichern</button>
                <button type="button" className="btn text-xs" onClick={() => setEdit(null)}>Abbrechen</button>
              </form>
            ) : (
              <>
                <span className={`flex-1 min-w-[9rem] text-sm ${s.cancelled ? 'line-through text-ink-tertiary' : ''}`}>
                  <span className="font-medium">{s.title}</span>
                  {s.startTime && <span className="text-ink-secondary"> · {s.startTime}{s.endTime ? ` bis ${s.endTime}` : ''}</span>}
                </span>
                {s.cancelled ? (
                  <span className="pill pill-warn">fällt aus</span>
                ) : (
                  <select
                    className="select !w-52 !h-9"
                    aria-label={`Fragebogen am ${dayLabel(s.day)}`}
                    disabled={busy}
                    value={s.override == null ? 'team' : s.override ? 'on' : 'off'}
                    onChange={(e) => patch(s, { feedback: e.target.value === 'team' ? null : e.target.value === 'on' })}
                  >
                    <option value="team">Wie Mannschaft ({teamOn ? 'an' : 'aus'})</option>
                    <option value="on">Fragebogen an</option>
                    <option value="off">Fragebogen aus</option>
                  </select>
                )}
                {s.kind === 'unit' ? (
                  <RowMenu label={`Aktionen für ${s.title} am ${dayLabel(s.day)}`}>
                    <button type="button" className="menu-item" onClick={() => patch(s, { cancelled: !s.cancelled })}>{s.cancelled ? 'Findet doch statt' : 'Fällt aus'}</button>
                    <button type="button" className="menu-item" onClick={() => setEdit({ id: s.id, startTime: s.startTime ?? '19:00', endTime: s.endTime ?? '20:30' })}>Uhrzeit ändern</button>
                    {!s.auto && (
                      <button type="button" className="menu-item text-danger-text hover:bg-danger-bg"
                        onClick={() => { if (confirm('Termin wirklich löschen?')) run(`/api/training-units/${s.id}`, 'DELETE') }}>
                        Löschen
                      </button>
                    )}
                  </RowMenu>
                ) : <span className="w-8" />}
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
