'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { absenceTypeLabel, formatDate, ABSENCE_TYPES, BODY_REGIONS, BODY_SIDES, bodySideShort, RTP_STAGES, rtpStageLabel, rtpStageClass } from '@/lib/labels'
import { absenceDays } from '@/lib/metrics'

export type AbsenceUpdateRow = {
  id: string
  date: string
  note: string
  expectedReturn: string | null
}

export type AbsenceMessageRow = {
  id: string
  authorName: string
  authorRole: string
  body: string
  createdAt: string
}

export type AbsenceRow = {
  id: string
  type: string
  startDate: string
  expectedReturn: string | null
  actualReturn: string | null
  diagnosis: string | null
  notes: string | null
  rtpStage: string | null
  trainingCleared: boolean
  restrictions: string | null
  bodyRegion: string | null
  bodySide: string | null
  updates: AbsenceUpdateRow[]
  messages: AbsenceMessageRow[]
}

type EditForm = {
  type: string
  startDate: string
  expectedReturn: string
  actualReturn: string
  bodyRegion: string
  bodySide: string
  diagnosis: string
  notes: string
}

export function AbsenceManager({
  playerId,
  absences,
  medical = true,
  editable = true,
  defaultOpen = false,
}: {
  playerId: string
  absences: AbsenceRow[]
  medical?: boolean
  editable?: boolean
  defaultOpen?: boolean
}) {
  const router = useRouter()
  const [open, setOpen] = useState(defaultOpen)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [f, setF] = useState({
    type: 'INJURY',
    startDate: new Date().toISOString().slice(0, 10),
    expectedReturn: '',
    actualReturn: '', // gesetzt = bereits abgeschlossen (z.B. Historie zugewechselter Spieler)
    bodyRegion: '',
    bodySide: '',
    diagnosis: '',
    notes: '',
  })
  // Bearbeiten eines bestehenden (auch abgeschlossenen) Ausfalls
  const [editingFor, setEditingFor] = useState<string | null>(null)
  const [ef, setEf] = useState<EditForm>({
    type: 'INJURY', startDate: '', expectedReturn: '', actualReturn: '', bodyRegion: '', bodySide: '', diagnosis: '', notes: '',
  })
  // Verlaufseintrag-Formular pro Ausfall
  const [addingFor, setAddingFor] = useState<string | null>(null)
  const [u, setU] = useState({ date: new Date().toISOString().slice(0, 10), note: '', expectedReturn: '' })
  // Reha-Handoff: Einschränkungs-Entwurf + Nachricht-Entwurf je Ausfall
  const [restrDraft, setRestrDraft] = useState<Record<string, string>>({})
  const [msgDraft, setMsgDraft] = useState<Record<string, string>>({})
  const [sort, setSort] = useState<'new' | 'old' | 'type' | 'region'>('new')

  function set(k: keyof typeof f, v: string) {
    setF((p) => ({ ...p, [k]: v }))
  }

  async function patchReha(id: string, body: Record<string, unknown>) {
    const res = await fetch(`/api/absences/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (res.ok) router.refresh()
    else setError((await res.json().catch(() => ({}))).error ?? 'Fehler')
  }
  async function postMessage(id: string) {
    const body = (msgDraft[id] ?? '').trim()
    if (!body) return
    const res = await fetch(`/api/absences/${id}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body }),
    })
    if (res.ok) {
      setMsgDraft((m) => ({ ...m, [id]: '' }))
      router.refresh()
    } else setError((await res.json().catch(() => ({}))).error ?? 'Fehler')
  }

  async function create(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const res = await fetch('/api/absences', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerId,
        type: f.type,
        startDate: f.startDate,
        expectedReturn: f.expectedReturn || null,
        actualReturn: f.actualReturn || null,
        bodyRegion: f.bodyRegion || null,
        bodySide: f.bodySide || null,
        diagnosis: f.diagnosis || null,
        notes: f.notes || null,
      }),
    })
    setBusy(false)
    if (res.ok) {
      setF({ type: 'INJURY', startDate: new Date().toISOString().slice(0, 10), expectedReturn: '', actualReturn: '', bodyRegion: '', bodySide: '', diagnosis: '', notes: '' })
      setOpen(false)
      router.refresh()
    } else {
      setError((await res.json()).error ?? 'Fehler beim Speichern')
    }
  }

  function startEdit(a: AbsenceRow) {
    setEditingFor(a.id)
    setEf({
      type: a.type,
      startDate: a.startDate,
      expectedReturn: a.expectedReturn ?? '',
      actualReturn: a.actualReturn ?? '',
      bodyRegion: a.bodyRegion ?? '',
      bodySide: a.bodySide ?? '',
      diagnosis: a.diagnosis ?? '',
      notes: a.notes ?? '',
    })
  }
  async function saveEdit(id: string) {
    setBusy(true); setError(null)
    const res = await fetch(`/api/absences/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: ef.type,
        startDate: ef.startDate,
        expectedReturn: ef.expectedReturn || null,
        actualReturn: ef.actualReturn || null,
        bodyRegion: ef.bodyRegion || null,
        bodySide: ef.bodySide || null,
        diagnosis: ef.diagnosis || null,
        notes: ef.notes || null,
      }),
    })
    setBusy(false)
    if (res.ok) { setEditingFor(null); router.refresh() }
    else setError((await res.json().catch(() => ({}))).error ?? 'Fehler beim Speichern')
  }

  async function addUpdate(e: React.FormEvent, absenceId: string) {
    e.preventDefault()
    if (!u.note.trim()) return
    setBusy(true)
    setError(null)
    const res = await fetch('/api/absence-updates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ absenceId, date: u.date, note: u.note, expectedReturn: u.expectedReturn || null }),
    })
    setBusy(false)
    if (res.ok) {
      setU({ date: new Date().toISOString().slice(0, 10), note: '', expectedReturn: '' })
      setAddingFor(null)
      router.refresh()
    } else {
      setError((await res.json()).error ?? 'Fehler beim Speichern')
    }
  }

  async function markReturned(id: string) {
    const today = new Date().toISOString().slice(0, 10)
    const res = await fetch(`/api/absences/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actualReturn: today }),
    })
    if (res.ok) router.refresh()
  }

  async function remove(id: string) {
    if (!confirm('Diesen Ausfall-Eintrag (inkl. Verlauf) löschen?')) return
    const res = await fetch(`/api/absences/${id}`, { method: 'DELETE' })
    if (res.ok) router.refresh()
  }

  const totalDays = absences.reduce((s, a) => s + absenceDays(a.startDate, a.actualReturn), 0)

  // Häufigkeit je Art (schneller Überblick über Wiederauftreten)
  const typeCounts = absences.reduce<Record<string, number>>((acc, a) => {
    acc[a.type] = (acc[a.type] ?? 0) + 1
    return acc
  }, {})

  // Region inkl. Seite als Label, z.B. "Knie li." – linke und rechte Seite getrennt zählen
  const regionSideLabel = (a: AbsenceRow) =>
    a.bodyRegion ? `${a.bodyRegion}${a.bodySide ? ' ' + bodySideShort(a.bodySide) : ''}` : ''

  // Häufigkeit je Körperregion+Seite (z.B. "Knie li. ×3") – erkennt wiederkehrende Problemzonen
  const regionCounts = absences.reduce<Record<string, number>>((acc, a) => {
    const key = regionSideLabel(a)
    if (key) acc[key] = (acc[key] ?? 0) + 1
    return acc
  }, {})

  const sorted = [...absences].sort((a, b) => {
    if (sort === 'type') {
      const t = a.type.localeCompare(b.type)
      if (t !== 0) return t
      return new Date(b.startDate).getTime() - new Date(a.startDate).getTime()
    }
    if (sort === 'region') {
      const r = (regionSideLabel(a) || 'zzz').localeCompare(regionSideLabel(b) || 'zzz')
      if (r !== 0) return r
      return new Date(b.startDate).getTime() - new Date(a.startDate).getTime()
    }
    const d = new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
    return sort === 'old' ? d : -d
  })

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
        <p className="text-xs text-ink-secondary">
          Ausfalltage gesamt: <strong>{totalDays}</strong> · {absences.length} Einträge
        </p>
        <div className="flex items-center gap-2">
          {absences.length > 1 && (
            <select className="select py-1 text-xs max-w-[150px]" value={sort} onChange={(e) => setSort(e.target.value as any)}>
              <option value="new">Neueste zuerst</option>
              <option value="old">Älteste zuerst</option>
              <option value="type">Nach Art gruppiert</option>
              <option value="region">Nach Körperregion</option>
            </select>
          )}
          {!open && medical && <button className="btn" onClick={() => setOpen(true)}>+ Ausfall erfassen</button>}
        </div>
      </div>

      {absences.length > 1 && (
        <div className="flex flex-wrap gap-1.5 mb-2">
          {Object.entries(typeCounts)
            .sort((a, b) => b[1] - a[1])
            .map(([t, n]) => (
              <span key={t} className={`pill text-[11px] ${n > 1 ? 'pill-warn' : ''}`}>
                {absenceTypeLabel(t)} ×{n}
              </span>
            ))}
          {Object.entries(regionCounts).filter(([, n]) => n > 1).length > 0 && (
            <span className="text-[11px] text-ink-tertiary self-center">·</span>
          )}
          {Object.entries(regionCounts)
            .filter(([, n]) => n > 1)
            .sort((a, b) => b[1] - a[1])
            .map(([r, n]) => (
              <span key={r} className="pill pill-warn text-[11px]" title="Wiederkehrende Körperregion">
                📍 {r} ×{n}
              </span>
            ))}
        </div>
      )}

      {error && <p className="text-sm text-danger-text mb-2">{error}</p>}

      {open && (
        <form onSubmit={create} className="space-y-2 border border-border-tertiary rounded-md p-3 bg-bg-secondary mb-3">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            <div>
              <label className="label">Art</label>
              <select className="select" value={f.type} onChange={(e) => set('type', e.target.value)}>
                {ABSENCE_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Beginn *</label>
              <input type="date" className="input" required value={f.startDate} onChange={(e) => set('startDate', e.target.value)} />
            </div>
            <div>
              <label className="label">Voraussichtlich zurück</label>
              <input type="date" className="input" value={f.actualReturn ? '' : f.expectedReturn} disabled={!!f.actualReturn} onChange={(e) => set('expectedReturn', e.target.value)} />
            </div>
            <div>
              <label className="label">Wieder fit</label>
              <input type="date" className="input" value={f.actualReturn} onChange={(e) => set('actualReturn', e.target.value)} />
            </div>
          </div>
          <p className="text-[11px] text-ink-tertiary -mt-1">
            „Wieder fit" setzen, um einen <strong>bereits abgeschlossenen</strong> Ausfall zu
            erfassen (z.B. Verletzungshistorie zugewechselter Spielerinnen).
          </p>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label">Körperregion</label>
              <select className="select" value={f.bodyRegion} onChange={(e) => set('bodyRegion', e.target.value)}>
                <option value="">– keine –</option>
                {BODY_REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Seite</label>
              <select className="select" value={f.bodySide} onChange={(e) => set('bodySide', e.target.value)}>
                <option value="">–</option>
                {BODY_SIDES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <p className="text-[11px] text-ink-tertiary col-span-2 -mt-1">Für die Auswertung wiederkehrender Verletzungen (z.B. „Knie li. ×3").</p>
          </div>
          <div>
            <label className="label">Diagnose</label>
            <input className="input" placeholder="z.B. Innenbandanriss li. Knie" value={f.diagnosis} onChange={(e) => set('diagnosis', e.target.value)} />
          </div>
          <div>
            <label className="label">Notizen</label>
            <textarea className="textarea" rows={2} value={f.notes} onChange={(e) => set('notes', e.target.value)} />
          </div>
          <div className="flex gap-2 justify-end">
            <button type="button" className="btn" onClick={() => setOpen(false)}>Abbrechen</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? '…' : 'Speichern'}</button>
          </div>
        </form>
      )}

      {absences.length === 0 && (
        <p className="text-sm text-ink-secondary py-2">Keine Ausfälle erfasst.</p>
      )}

      <div className="space-y-3">
        {sorted.map((a) => {
          const running = !a.actualReturn
          return (
            <div key={a.id} className="border border-border-tertiary rounded-md p-3">
              <div className="flex justify-between items-start">
                <div>
                  <span className="font-medium">{absenceTypeLabel(a.type)}</span>{' '}
                  {running
                    ? <span className="pill pill-danger">läuft</span>
                    : <span className="pill pill-success">beendet</span>}
                  {a.bodyRegion && <span className="pill text-[11px] ml-1">📍 {regionSideLabel(a)}</span>}
                  <div className="text-xs text-ink-secondary mt-0.5">
                    {formatDate(a.startDate)} –{' '}
                    {a.actualReturn
                      ? formatDate(a.actualReturn)
                      : a.expectedReturn
                        ? `geplant ${formatDate(a.expectedReturn)}`
                        : 'offen'}{' '}
                    · {absenceDays(a.startDate, a.actualReturn)} Tage
                    {medical && a.diagnosis && ` · ${a.diagnosis}`}
                  </div>
                  {medical && a.notes && <div className="text-xs text-ink-tertiary mt-0.5">{a.notes}</div>}
                </div>
                <div className="whitespace-nowrap">
                  {running && medical && (
                    <button className="btn mr-1" onClick={() => markReturned(a.id)}>zurück heute</button>
                  )}
                  {medical && <button className="btn mr-1" onClick={() => editingFor === a.id ? setEditingFor(null) : startEdit(a)}>{editingFor === a.id ? 'Schließen' : 'Bearbeiten'}</button>}
                  {medical && <button className="btn" onClick={() => remove(a.id)}>×</button>}
                </div>
              </div>

              {/* Bearbeiten — auch für abgeschlossene Ausfälle */}
              {editingFor === a.id && medical && (
                <form
                  onSubmit={(e) => { e.preventDefault(); saveEdit(a.id) }}
                  className="mt-2 space-y-2 border border-border-tertiary rounded-md p-3 bg-bg-secondary"
                >
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                    <div>
                      <label className="label">Art</label>
                      <select className="select" value={ef.type} onChange={(e) => setEf({ ...ef, type: e.target.value })}>
                        {ABSENCE_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="label">Beginn *</label>
                      <input type="date" className="input" required value={ef.startDate} onChange={(e) => setEf({ ...ef, startDate: e.target.value })} />
                    </div>
                    <div>
                      <label className="label">Voraussichtlich zurück</label>
                      <input type="date" className="input" value={ef.actualReturn ? '' : ef.expectedReturn} disabled={!!ef.actualReturn} onChange={(e) => setEf({ ...ef, expectedReturn: e.target.value })} />
                    </div>
                    <div>
                      <label className="label">Wieder fit</label>
                      <input type="date" className="input" value={ef.actualReturn} onChange={(e) => setEf({ ...ef, actualReturn: e.target.value })} />
                    </div>
                    <div>
                      <label className="label">Körperregion</label>
                      <select className="select" value={ef.bodyRegion} onChange={(e) => setEf({ ...ef, bodyRegion: e.target.value })}>
                        <option value="">– keine –</option>
                        {BODY_REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="label">Seite</label>
                      <select className="select" value={ef.bodySide} onChange={(e) => setEf({ ...ef, bodySide: e.target.value })}>
                        <option value="">–</option>
                        {BODY_SIDES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    </div>
                  </div>
                  <p className="text-[11px] text-ink-tertiary -mt-1">
                    „Wieder fit" leeren, um einen abgeschlossenen Ausfall wieder zu <strong>öffnen</strong>.
                  </p>
                  <div>
                    <label className="label">Diagnose</label>
                    <input className="input" value={ef.diagnosis} onChange={(e) => setEf({ ...ef, diagnosis: e.target.value })} />
                  </div>
                  <div>
                    <label className="label">Notizen</label>
                    <textarea className="textarea" rows={2} value={ef.notes} onChange={(e) => setEf({ ...ef, notes: e.target.value })} />
                  </div>
                  <div className="flex gap-2 justify-end">
                    <button type="button" className="btn" onClick={() => setEditingFor(null)}>Abbrechen</button>
                    <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? '…' : 'Speichern'}</button>
                  </div>
                </form>
              )}

              {/* Reha-Handoff — nur bei laufendem Fall interaktiv */}
              {running ? (
              <div className="mt-2 rounded-md border border-border-tertiary bg-bg-secondary/40 p-2 space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className={`pill ${rtpStageClass(a.rtpStage)}`}>{rtpStageLabel(a.rtpStage)}</span>
                  {a.trainingCleared
                    ? <span className="pill pill-success">Training freigegeben</span>
                    : <span className="pill">nicht freigegeben</span>}
                </div>
                {medical ? (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div>
                      <label className="label">Reha-Stufe</label>
                      <select
                        className="select py-1 text-xs"
                        value={a.rtpStage ?? ''}
                        onChange={(e) => patchReha(a.id, { rtpStage: e.target.value || null })}
                      >
                        <option value="">—</option>
                        {RTP_STAGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    </div>
                    <div className="flex items-end">
                      <label className="flex items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={a.trainingCleared}
                          onChange={(e) => patchReha(a.id, { trainingCleared: e.target.checked })}
                        />
                        fürs Mannschaftstraining freigeben
                      </label>
                    </div>
                    <div>
                      <label className="label">Einschränkungen (Trainer-sichtbar)</label>
                      <div className="flex gap-1">
                        <input
                          className="input py-1 text-xs"
                          placeholder="z.B. kein Sprint, kein Vollkontakt"
                          value={restrDraft[a.id] ?? a.restrictions ?? ''}
                          onChange={(e) => setRestrDraft((r) => ({ ...r, [a.id]: e.target.value }))}
                        />
                        <button
                          type="button"
                          className="btn text-xs"
                          onClick={() => patchReha(a.id, { restrictions: (restrDraft[a.id] ?? a.restrictions ?? '') || null })}
                        >
                          ✓
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  a.restrictions && (
                    <div className="text-xs">
                      <span className="font-medium">Einschränkungen: </span>{a.restrictions}
                    </div>
                  )
                )}

                {/* Koordinations-Thread (Trainer ↔ Physio) */}
                <div className="pt-1 border-t border-border-tertiary">
                  <div className="text-[11px] font-medium text-ink-secondary mb-1">Abstimmung</div>
                  {a.messages.length === 0 && (
                    <p className="text-[11px] text-ink-tertiary">Noch keine Nachrichten.</p>
                  )}
                  <div className="space-y-1">
                    {a.messages.map((m) => (
                      <div key={m.id} className="text-xs">
                        <span className="text-ink-tertiary">{formatDate(m.createdAt)} · {m.authorName}:</span> {m.body}
                      </div>
                    ))}
                  </div>
                  {editable && (
                    <div className="flex gap-1 mt-1">
                      <input
                        className="input py-1 text-xs"
                        placeholder="Nachricht an Trainer/Physio…"
                        value={msgDraft[a.id] ?? ''}
                        onChange={(e) => setMsgDraft((m) => ({ ...m, [a.id]: e.target.value }))}
                        onKeyDown={(e) => { if (e.key === 'Enter') postMessage(a.id) }}
                      />
                      <button type="button" className="btn text-xs" onClick={() => postMessage(a.id)}>Senden</button>
                    </div>
                  )}
                </div>
              </div>
              ) : (
                a.messages.length > 0 && (
                  <div className="mt-2 rounded-md border border-border-tertiary bg-bg-secondary/40 p-2">
                    <div className="text-[11px] font-medium text-ink-secondary mb-1">Abstimmung (Historie)</div>
                    <div className="space-y-1">
                      {a.messages.map((m) => (
                        <div key={m.id} className="text-xs">
                          <span className="text-ink-tertiary">{formatDate(m.createdAt)} · {m.authorName}:</span> {m.body}
                        </div>
                      ))}
                    </div>
                  </div>
                )
              )}

              {/* klinischer Verlauf — nur Physio/Admin */}
              {medical && a.updates.length > 0 && (
                <div className="mt-2 pl-3 border-l-2 border-border-tertiary space-y-1">
                  {a.updates.map((up) => (
                    <div key={up.id} className="text-sm">
                      <span className="text-ink-secondary">{formatDate(up.date)}</span> — {up.note}
                      {up.expectedReturn && (
                        <span className="text-accent"> · neue Prognose: {formatDate(up.expectedReturn)}</span>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {medical && running && (addingFor === a.id ? (
                <form onSubmit={(e) => addUpdate(e, a.id)} className="mt-2 space-y-2 border border-border-tertiary rounded-md p-2 bg-bg-secondary">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="label">Datum</label>
                      <input type="date" className="input" value={u.date} onChange={(e) => setU({ ...u, date: e.target.value })} />
                    </div>
                    <div>
                      <label className="label">Neue Prognose (optional)</label>
                      <input type="date" className="input" value={u.expectedReturn} onChange={(e) => setU({ ...u, expectedReturn: e.target.value })} />
                    </div>
                  </div>
                  <div>
                    <label className="label">Notiz *</label>
                    <input className="input" required value={u.note} onChange={(e) => setU({ ...u, note: e.target.value })} />
                  </div>
                  <div className="flex gap-2 justify-end">
                    <button type="button" className="btn" onClick={() => setAddingFor(null)}>Abbrechen</button>
                    <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? '…' : 'Speichern'}</button>
                  </div>
                </form>
              ) : (
                <button
                  className="btn mt-2"
                  onClick={() => { setU({ date: new Date().toISOString().slice(0, 10), note: '', expectedReturn: '' }); setAddingFor(a.id) }}
                >
                  + Verlaufseintrag
                </button>
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}
