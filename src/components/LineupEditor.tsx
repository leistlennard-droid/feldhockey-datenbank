'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  LINEUP_MODES,
  BENCH_SIZE,
  formationOptions,
  getFormation,
  defaultFormation,
  pitchVariant,
  autoAssign,
  nextColor,
  colorHex,
  type SquadPlayer,
  type LineupMode,
} from '@/lib/lineup'
import { positionShort, POSITIONS } from '@/lib/labels'
import { LineupPitch, Jersey, type DragItem } from '@/components/LineupPitch'

function topSubTeam(squad: SquadPlayer[]): string {
  const counts: Record<string, number> = {}
  for (const p of squad) if (p.subTeam) counts[p.subTeam] = (counts[p.subTeam] ?? 0) + 1
  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1])
  return entries[0]?.[0] ?? ''
}

export type LineupInitial = {
  mode: LineupMode
  formation: string | null
  subTeam: string | null
  date: string // ISO yyyy-mm-dd
  opponent: string | null
  notesOffense: string | null
  notesDefense: string | null
  notesGeneral: string | null
  slots: (string | null)[]
  colors: Record<string, string>
  posOverrides: Record<string, string>
  roles: Record<string, string>
}

export function LineupEditor({
  squad,
  roster = [],
  teamId,
  lineupId,
  initial,
  onClose,
}: {
  squad: SquadPlayer[]
  roster?: SquadPlayer[]
  teamId: string | null
  lineupId?: string
  initial?: LineupInitial
  onClose: () => void
}) {
  const router = useRouter()
  const isEdit = !!lineupId
  const [mode, setMode] = useState<LineupMode>(initial?.mode ?? 'FELD')
  const [formation, setFormation] = useState(
    initial?.formation ?? defaultFormation(initial?.mode ?? 'FELD'),
  )
  const [subTeam, setSubTeam] = useState(() => initial?.subTeam ?? topSubTeam(squad))
  const [date, setDate] = useState(initial?.date ?? new Date().toISOString().slice(0, 10))
  const [opponent, setOpponent] = useState(initial?.opponent ?? '')
  const [nOff, setNOff] = useState(initial?.notesOffense ?? '')
  const [nDef, setNDef] = useState(initial?.notesDefense ?? '')
  const [nGen, setNGen] = useState(initial?.notesGeneral ?? '')
  const init = useMemo(() => autoAssign(squad, getFormation('FELD', '3-2-3')), [squad])
  const [slots, setSlots] = useState<(string | null)[]>(initial?.slots ?? init.slots)
  // Arbeits-Kader (kann um nicht-ausgewählte Spielerinnen ergänzt werden)
  const [squadList, setSquadList] = useState<SquadPlayer[]>(squad)
  const [colors, setColors] = useState<Record<string, string>>(initial?.colors ?? {})
  const [posOverrides, setPosOverrides] = useState<Record<string, string>>(initial?.posOverrides ?? {})
  const [roles, setRoles] = useState<Record<string, string>>(initial?.roles ?? {})
  const [drag, setDrag] = useState<DragItem | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [savedId, setSavedId] = useState<string | null>(null)

  const playerMap = useMemo(
    () => Object.fromEntries(squadList.map((p) => [p.id, p])),
    [squadList],
  )
  const tpl = getFormation(mode, formation)
  const benchIds = squadList.map((p) => p.id).filter((id) => !slots.includes(id))
  const benchSlots = BENCH_SIZE[mode]
  // Spielerinnen, die (noch) nicht im Kader der Aufstellung sind
  const available = useMemo(
    () => roster.filter((r) => !squadList.some((s) => s.id === r.id)),
    [roster, squadList],
  )

  function addPlayer(id: string) {
    const p = roster.find((r) => r.id === id)
    if (p) setSquadList((cur) => (cur.some((s) => s.id === id) ? cur : [...cur, p]))
  }
  function removePlayer(id: string) {
    setSlots((cur) => cur.map((s) => (s === id ? null : s)))
    setSquadList((cur) => cur.filter((s) => s.id !== id))
    setColors((c) => {
      if (!(id in c)) return c
      const out = { ...c }
      delete out[id]
      return out
    })
    setPosOverrides((c) => {
      if (!(id in c)) return c
      const out = { ...c }
      delete out[id]
      return out
    })
  }

  function changeMode(m: LineupMode) {
    setMode(m)
    const f = defaultFormation(m)
    setFormation(f)
    setSlots(autoAssign(squadList, getFormation(m, f)).slots)
  }
  function changeFormation(f: string) {
    setFormation(f)
    setSlots(autoAssign(squadList, getFormation(mode, f)).slots)
  }
  function assign(i: number, pid: string) {
    setSlots((cur) => {
      const next = [...cur]
      if (pid === '') { next[i] = null; return next }
      for (let k = 0; k < next.length; k++) if (next[k] === pid) next[k] = null
      next[i] = pid
      return next
    })
  }
  function dropOnSlot(i: number) {
    if (!drag) return
    if (drag.kind === 'slot') {
      const a = drag.index
      setSlots((cur) => {
        const n = [...cur]
        const t = n[a]
        n[a] = n[i]
        n[i] = t
        return n
      })
    } else {
      assign(i, drag.playerId)
    }
    setDrag(null)
  }
  function dropOnBench() {
    if (drag?.kind === 'slot') {
      const a = drag.index
      setSlots((cur) => {
        const n = [...cur]
        n[a] = null
        return n
      })
    }
    setDrag(null)
  }
  function setPos(playerId: string, pos: string) {
    setPosOverrides((c) => {
      const out = { ...c }
      const base = playerMap[playerId]?.position
      if (pos && pos !== base) out[playerId] = pos
      else delete out[playerId]
      return out
    })
  }
  function setRole(i: number, role: string) {
    setRoles((c) => {
      const out = { ...c }
      if (role) out[String(i)] = role
      else delete out[String(i)]
      return out
    })
  }
  function cycleColor(playerId: string) {
    setColors((c) => {
      const nx = nextColor(c[playerId])
      const out = { ...c }
      if (nx) out[playerId] = nx
      else delete out[playerId]
      return out
    })
  }

  async function save() {
    setBusy(true)
    setError(null)
    const body = {
      ...(isEdit ? {} : { teamId }),
      date,
      mode,
      formation: mode === 'HALLE' ? 'HALLE' : formation,
      subTeam: subTeam || null,
      colors,
      posOverrides,
      roles,
      opponent: opponent || null,
      notesOffense: nOff || null,
      notesDefense: nDef || null,
      notesGeneral: nGen || null,
      slots,
      bench: benchIds,
    }
    const res = await fetch(
      isEdit ? `/api/lineups/${lineupId}` : '/api/lineups',
      {
        method: isEdit ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
    )
    setBusy(false)
    if (res.ok) {
      const j = await res.json().catch(() => ({}))
      if (isEdit) {
        router.refresh()
        onClose()
      } else {
        setSavedId(j.id)
        router.refresh()
      }
    } else {
      setError((await res.json().catch(() => ({}))).error ?? 'Fehler beim Speichern')
    }
  }

  return (
    <div className="fixed inset-0 z-[60] bg-black/30 backdrop-blur-[2px] overflow-y-auto p-2 sm:p-4" onClick={onClose}>
      <div className="card max-w-5xl mx-auto my-2 sm:my-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-3">
          <h3 className="section-title mb-0">{isEdit ? 'Aufstellung — bearbeiten' : 'Aufstellung — Spieltag'}</h3>
          <button className="btn" onClick={onClose}>Schließen</button>
        </div>

        {error && <p className="text-sm text-danger-text mb-2">{error}</p>}
        {savedId && (
          <p className="text-sm text-success-text mb-2">
            Gespeichert.{' '}
            <a href={`/lineups/${savedId}`} className="underline" target="_blank" rel="noreferrer">
              Aufstellung öffnen / drucken →
            </a>
          </p>
        )}

        <div className="grid grid-cols-2 md:grid-cols-5 gap-2 mb-4">
          <div>
            <label className="label">Modus</label>
            <select className="select" value={mode} onChange={(e) => changeMode(e.target.value as LineupMode)}>
              {LINEUP_MODES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Grundordnung</label>
            <select
              className="select"
              value={mode === 'HALLE' ? 'HALLE' : formation}
              disabled={mode === 'HALLE'}
              onChange={(e) => changeFormation(e.target.value)}
            >
              {mode === 'HALLE'
                ? <option value="HALLE">5+TW (fix)</option>
                : formationOptions(mode).map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Mannschaft / Unterteam</label>
            <input className="input" value={subTeam} onChange={(e) => setSubTeam(e.target.value)} placeholder="z.B. wU12.1" />
          </div>
          <div>
            <label className="label">Datum</label>
            <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <label className="label">Gegner</label>
            <input className="input" value={opponent} onChange={(e) => setOpponent(e.target.value)} placeholder="z.B. HC Nord" />
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-5">
          <div>
            <LineupPitch
              tpl={tpl}
              slots={slots}
              players={playerMap}
              colors={colors}
              variant={pitchVariant(mode)}
              editable
              squad={squadList}
              onAssign={assign}
              onCycleColor={cycleColor}
              onRemove={removePlayer}
              onStartSlotDrag={(i) => setDrag({ kind: 'slot', index: i })}
              onDropSlot={dropOnSlot}
              roles={roles}
              onSetRole={setRole}
            />
            <p className="text-[11px] text-ink-tertiary mt-2">
              Gleiche Farben = ein Wechselflight.
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <div className="text-xs font-medium mb-1">Bank <span className="text-ink-tertiary font-normal">(Trikot hierher ziehen)</span></div>
              <div
                className="grid grid-cols-3 gap-2 rounded-md border border-dashed border-border-tertiary p-2"
                onDragOver={(e) => e.preventDefault()}
                onDrop={dropOnBench}
              >
                {Array.from({ length: benchSlots }).map((_, i) => {
                  const id = benchIds[i]
                  const p = id ? playerMap[id] : null
                  const hex = id ? colorHex(colors[id]) : null
                  if (!p || !id) {
                    return (
                      <div
                        key={i}
                        className="flex flex-col items-center justify-center gap-1 h-[96px] rounded border border-dashed border-border-tertiary bg-bg-secondary/50 px-1"
                      >
                        <span className="text-[11px] italic text-ink-tertiary">frei</span>
                        {available.length > 0 && (
                          <select
                            title="Nicht ausgewählte Spielerin auf die Bank"
                            className="w-full text-[10px] rounded border border-border-tertiary bg-bg-primary px-1 py-0.5 outline-none"
                            value=""
                            onChange={(e) => e.target.value && addPlayer(e.target.value)}
                          >
                            <option value="">+ hinzufügen</option>
                            {available.map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.name}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    )
                  }
                  return (
                    <div
                      key={i}
                      draggable
                      onDragStart={() => setDrag({ kind: 'bench', playerId: id })}
                      className="group relative flex flex-col items-center cursor-grab active:cursor-grabbing"
                    >
                      <Jersey label={p.jersey ?? positionShort(p.position)} accent={hex} className="w-12 h-12 sm:w-14 sm:h-14" />
                      <button
                        type="button"
                        title="Entfernen (krank/verletzt)"
                        onClick={() => removePlayer(id)}
                        className="absolute left-1 top-0 w-4 h-4 rounded-full bg-danger text-white text-[10px] leading-none flex items-center justify-center shadow opacity-50 hover:opacity-100 transition"
                      >
                        ×
                      </button>
                      <button
                        type="button"
                        title="Wechsel-Farbe"
                        onClick={() => cycleColor(id)}
                        className="absolute right-1 top-0 w-4 h-4 rounded-full border-2 border-white shadow"
                        style={{ background: hex ?? 'rgba(255,255,255,0.7)' }}
                      />
                      <span className="text-[10px] leading-tight text-center truncate max-w-[88px]">
                        {p.name}
                      </span>
                      <select
                        title="Position (manuell anpassbar)"
                        value={posOverrides[id] ?? p.position}
                        onChange={(e) => setPos(id, e.target.value)}
                        className="mt-0.5 text-[10px] rounded border border-border-tertiary bg-bg-secondary px-1 py-0.5 outline-none"
                      >
                        {POSITIONS.map((po) => (
                          <option key={po.value} value={po.value}>
                            ({po.short})
                          </option>
                        ))}
                      </select>
                    </div>
                  )
                })}
              </div>
              {benchIds.length > benchSlots && (
                <p className="text-[11px] text-warn-text mt-1">
                  {benchIds.length - benchSlots} weitere nicht aufgestellt.
                </p>
              )}
            </div>

            <div>
              <label className="label">Notizen Offensiv</label>
              <textarea className="textarea" rows={2} value={nOff} onChange={(e) => setNOff(e.target.value)} />
            </div>
            <div>
              <label className="label">Notizen Defensiv</label>
              <textarea className="textarea" rows={2} value={nDef} onChange={(e) => setNDef(e.target.value)} />
            </div>
            <div>
              <label className="label">Notizen Allgemein</label>
              <textarea className="textarea" rows={2} value={nGen} onChange={(e) => setNGen(e.target.value)} />
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 mt-4">
          <button className="btn" onClick={onClose}>Abbrechen</button>
          <button className="btn btn-primary" disabled={busy} onClick={save}>
            {busy ? '…' : isEdit ? 'Änderungen speichern' : savedId ? 'Erneut speichern' : 'Aufstellung speichern'}
          </button>
        </div>
      </div>
    </div>
  )
}
