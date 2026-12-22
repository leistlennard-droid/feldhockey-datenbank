'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { initials, positionShort, statusLabel, statusUntilLabel, POSITIONS, TRAINING_GROUPS, availabilityReasonLabel, formatDate } from '@/lib/labels'
import type { CornerJobView, CornerRoleView } from '@/lib/corner'
import { SortableTable, type Column } from '@/components/SortableTable'
import { PlayerInjuryAction } from '@/components/PlayerInjuryAction'
import { PlayerAttentionAction } from '@/components/PlayerAttentionAction'
import { PlayerAvailabilityAction } from '@/components/PlayerAvailabilityAction'
import { RowMenu } from '@/components/RowMenu'
import { LineupEditor } from '@/components/LineupEditor'
import type { SquadPlayer } from '@/lib/lineup'

const POSITION_OPTS = [{ value: '', label: 'Alle Positionen' }, ...POSITIONS]

const BULK_REASONS = [
  'Vereinswechsel',
  'Wechsel in den Erwachsenenbereich',
  'Wechsel in anderes Team',
  'Karriereende',
  'Längere Pause / inaktiv',
  'Sonstiges',
]

const STATUS_OPTS = [
  ['ACTIVE', 'Nur aktive'],
  ['', 'Alle (inkl. inaktiv)'],
  ['AVAILABLE', 'verfügbar'],
  ['INJURED', 'verletzt'],
  ['ILL', 'krank'],
  ['RETURNING', 'Aufbau'],
  ['SUSPENDED', 'gesperrt'],
  ['INACTIVE', 'inaktiv'],
] as const

export type KaderRow = {
  id: string
  isExtra: boolean // steht in der gewählten Mannschaft nur zusätzlich
  otherTeams: string[] // weitere Mannschaften außer der gewählten
  firstName: string
  lastName: string
  position: string
  subTeam: string | null
  trainingGroup: string | null
  jersey: number | null
  age: number
  birthYear?: number
  isCaptain: boolean
  coachScore: number | null
  status: string
  statusUntil: string | null
  cornerRoles: CornerRoleView[]
  needsAttention: boolean
  attentionNote: string | null
  availCurrent: { reason: string; endDate: string | null } | null
  availNext: { reason: string; startDate: string } | null
}

export type VisibleColumns = {
  subTeam?: boolean
  trainingGroup?: boolean
  coachScore?: boolean
}

// Positionen bewusst neutral (keine Ampelfarben — die sind dem Status vorbehalten)
const positionColor: Record<string, string> = {}

const statusColor: Record<string, string> = {
  AVAILABLE: 'pill-success',
  INJURED: 'pill-danger',
  ILL: 'pill-warn',
  RETURNING: 'pill-warn',
  SUSPENDED: 'pill-danger',
  INACTIVE: '',
}

export function KaderTable({
  rows,
  teamId = null,
  initialSub = '',
  initialTg = '',
  visible = {},
  editable = true,
  cornerJobs = [],
  teams = [],
  medical = false,
}: {
  teams?: { id: string; label: string; adult?: boolean }[]
  medical?: boolean
  rows: KaderRow[]
  teamId?: string | null
  initialSub?: string
  initialTg?: string
  visible?: VisibleColumns
  editable?: boolean
  cornerJobs?: CornerJobView[]
}) {
  const showSub = visible.subTeam !== false
  const showTg = visible.trainingGroup !== false
  const showScore = visible.coachScore !== false
  const router = useRouter()
  const [showLineup, setShowLineup] = useState(false)
  const [q, setQ] = useState('')
  const [pos, setPos] = useState('')
  const [corner, setCorner] = useState('')
  const [onlyAttention, setOnlyAttention] = useState(false)
  const [sub, setSub] = useState(initialSub)
  const [tg, setTg] = useState(initialTg)
  const [year, setYear] = useState('')
  // Statistik-Chips ändern die URL (?sub / ?tg) → Filter synchronisieren,
  // ohne Suche/Position/Auswahl zurückzusetzen.
  useEffect(() => { setSub(initialSub) }, [initialSub])
  useEffect(() => { setTg(initialTg) }, [initialTg])
  const [stat, setStat] = useState<string>('ACTIVE')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [bulkPos, setBulkPos] = useState(POSITIONS[0].value)
  const [bulkSub, setBulkSub] = useState('')
  const [bulkTg, setBulkTg] = useState('')
  const moveTargets = teams.filter((t) => t.id !== teamId)
  const [bulkTeam, setBulkTeam] = useState('')
  const addTargets = moveTargets.filter((t) => t.adult)
  const [bulkAdd, setBulkAdd] = useState('')
  const [bulkReason, setBulkReason] = useState(BULK_REASONS[0])
  const [bulkBusy, setBulkBusy] = useState(false)
  const [bulkMsg, setBulkMsg] = useState<string | null>(null)

  const subTeams = useMemo(
    () => Array.from(new Set(rows.map((r) => r.subTeam).filter((s): s is string => !!s))).sort(),
    [rows],
  )
  const trainingGroups = useMemo(
    () =>
      Array.from(
        new Set([
          ...TRAINING_GROUPS,
          ...rows.map((r) => r.trainingGroup).filter((s): s is string => !!s),
        ]),
      ).sort(),
    [rows],
  )

  const birthYears = useMemo(
    () => Array.from(new Set(rows.map((r) => r.birthYear).filter((y): y is number => !!y))).sort((a, b) => b - a),
    [rows],
  )

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return rows.filter((r) => {
      if (needle && !`${r.firstName} ${r.lastName}`.toLowerCase().includes(needle)) return false
      if (pos && r.position !== pos) return false
      if (corner && !r.cornerRoles.some((cr) => cr.jobId === corner)) return false
      if (onlyAttention && !r.needsAttention) return false
      if (sub && (r.subTeam ?? '') !== sub) return false
      if (tg && (r.trainingGroup ?? '') !== tg) return false
      if (year && String(r.birthYear ?? '') !== year) return false
      if (stat === 'ACTIVE') return r.status !== 'INACTIVE'
      if (stat && r.status !== stat) return false
      return true
    })
  }, [rows, q, pos, corner, onlyAttention, sub, tg, year, stat])

  const [showFilters, setShowFilters] = useState(false)
  // Zeilendichte: kompakt zeigt ~doppelt so viele Spielerinnen pro Bildschirm (pro Browser gemerkt)
  const [compact, setCompact] = useState(false)
  useEffect(() => { setCompact(localStorage.getItem('hub.kaderCompact') === '1') }, [])
  function toggleCompact() {
    setCompact((c) => { localStorage.setItem('hub.kaderCompact', c ? '0' : '1'); return !c })
  }

  const attentionCount = useMemo(() => rows.filter((r) => r.needsAttention).length, [rows])

  const filteredIds = filtered.map((r) => r.id)
  const allSel = filteredIds.length > 0 && filteredIds.every((id) => selected.has(id))

  function toggleRow(id: string) {
    setSelected((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  }
  function toggleAll() {
    setSelected(allSel ? new Set() : new Set(filteredIds))
  }

  async function bulk(action: string, value?: string, reason?: string) {
    const ids = filtered.filter((r) => selected.has(r.id)).map((r) => r.id)
    if (ids.length === 0) return
    if (action === 'archive' && !confirm(`${ids.length} Spielerin(nen) archivieren?`)) return
    if (action === 'setTeam') {
      const target = teams.find((t) => t.id === value)
      if (!target) return
      if (!confirm(`${ids.length} Spielerin(nen) nach „${target.label}“ verschieben? Alle Daten bleiben erhalten.`)) return
    }
    if (
      action === 'delete' &&
      !confirm(
        `${ids.length} Spielerin(nen) ENDGÜLTIG löschen?\n\n` +
          `Alle verknüpften Daten (Athletiktests, Gespräche, Verletzungen, Audit …) ` +
          `werden mitgelöscht. Das kann NICHT rückgängig gemacht werden.`,
      )
    )
      return
    setBulkBusy(true)
    setBulkMsg(null)
    const res = await fetch('/api/players/bulk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids, action, value, reason }),
    })
    setBulkBusy(false)
    if (res.ok) {
      const j = await res.json()
      setBulkMsg(
        `${j.updated} aktualisiert${j.skipped.length ? `, ${j.skipped.length} übersprungen` : ''}.`,
      )
      setSelected(new Set())
      router.refresh()
    } else {
      setBulkMsg((await res.json()).error ?? 'Fehler')
    }
  }

  const allColumns: Column<KaderRow>[] = [
    {
      key: 'select',
      hideOnMobile: true,
      sortable: false,
      label: (
        <input
          type="checkbox"
          checked={allSel}
          onChange={toggleAll}
          aria-label="Alle (gefiltert) auswählen"
        />
      ),
      render: (r) => (
        <input
          type="checkbox"
          checked={selected.has(r.id)}
          onChange={() => toggleRow(r.id)}
          onClick={(e) => e.stopPropagation()}
          aria-label="Auswählen"
        />
      ),
    },
    {
      key: 'attention',
      hideOnMobile: true,
      label: '',
      sortable: false,
      render: (r) => (
        <span className={r.needsAttention ? '' : 'md:opacity-0 md:group-hover/row:opacity-100 focus-within:opacity-100 transition-opacity'}>
        <PlayerAttentionAction
          playerId={r.id}
          playerName={`${r.firstName} ${r.lastName}`}
          needsAttention={r.needsAttention}
          attentionNote={r.attentionNote}
        />
        </span>
      ),
    },
    {
      key: 'name',
      label: 'Spielerin',
      value: (r) => `${r.lastName} ${r.firstName}`,
      render: (r) => (
        <Link href={`/players/${r.id}`} className="flex items-center gap-2.5 group" onClick={(e) => e.stopPropagation()}>
          <div className="w-7 h-7 rounded-full bg-accent-bg text-accent flex items-center justify-center text-[11px] font-medium">
            {initials(r.firstName, r.lastName)}
          </div>
          <span className="font-medium group-hover:text-accent">
            {r.firstName} {r.lastName}
            {r.isCaptain && <span className="ml-2 text-xs text-warn">©</span>}
            {r.otherTeams.length > 0 && <span className="pill ml-2 font-normal">auch {r.otherTeams.join(', ')}</span>}
          </span>
        </Link>
      ),
    },
    {
      key: 'subTeam',
      hideOnMobile: true,
      label: 'Unterteam',
      value: (r) => r.subTeam ?? '',
      render: (r) =>
        r.subTeam
          ? <span className="text-xs px-2 py-0.5 rounded bg-bg-secondary">{r.subTeam}</span>
          : <span className="text-ink-tertiary">—</span>,
    },
    {
      key: 'trainingGroup',
      hideOnMobile: true,
      label: 'TG',
      value: (r) => r.trainingGroup ?? '',
      render: (r) =>
        r.trainingGroup
          ? <span className="text-xs px-2 py-0.5 rounded bg-bg-secondary">{r.trainingGroup}</span>
          : <span className="text-ink-tertiary">—</span>,
    },
    {
      key: 'position',
      label: 'Pos.',
      value: (r) => r.position,
      render: (r) => (
        <span className={`text-xs font-medium px-2 py-0.5 rounded bg-bg-secondary text-ink-secondary ${positionColor[r.position] ?? ''}`}>
          {positionShort(r.position)}
        </span>
      ),
    },
    {
      key: 'corner',
      hideOnMobile: true,
      label: 'Ecke',
      sortable: false,
      render: (r) => {
        if (r.cornerRoles.length === 0) return <span className="text-ink-tertiary">—</span>
        return (
          <div className="flex flex-wrap gap-1 max-w-[200px]">
            {r.cornerRoles.map((c) => (
              <span
                key={c.jobId}
                className={`text-[10px] px-1.5 py-0.5 rounded border ${c.side === 'OFFENSE' ? 'border-area-spieltag/30 text-area-spieltag' : 'border-area-kader/30 text-area-kader'}`}
                title={`${c.side === 'OFFENSE' ? 'Offensiv' : 'Defensiv'}: ${c.name} · Rang ${c.rank}`}
              >
                {c.name} <span className="opacity-70">{c.rank}</span>
              </span>
            ))}
          </div>
        )
      },
    },
    { key: 'age', label: 'Alter', align: 'right', value: (r) => r.age, render: (r) => r.age },
    {
      key: 'coachScore',
      hideOnMobile: true,
      label: 'Coach-Score',
      align: 'right',
      value: (r) => r.coachScore,
      render: (r) => (r.coachScore != null ? r.coachScore.toFixed(1) : '—'),
    },
    {
      key: 'status',
      label: 'Status',
      value: (r) => r.status,
      render: (r) => {
        const until = statusUntilLabel(r.status, r.statusUntil)
        return (
          <div>
            {medical && r.status !== 'INACTIVE' ? (
              <PlayerInjuryAction
                variant="badge"
                playerId={r.id}
                playerName={`${r.firstName} ${r.lastName}`}
                status={r.status}
                badgeLabel={statusLabel(r.status)}
                badgeClass={statusColor[r.status] ?? ''}
              />
            ) : (
              <span className={`pill ${statusColor[r.status] ?? ''}`}>{statusLabel(r.status)}</span>
            )}
            {until && <div className="hidden md:block text-[11px] text-ink-tertiary mt-0.5">{until}</div>}
            {r.needsAttention && (
              <div className="mt-1 inline-flex items-center gap-1 text-[11px] px-1.5 py-0.5 rounded bg-danger-bg text-danger-text max-w-[200px]">
                <span>⚠</span>
                <span className="truncate" title={r.attentionNote ?? 'Zu klären'}>{r.attentionNote || 'Zu klären'}</span>
              </div>
            )}
            {r.availCurrent ? (
              <div className="mt-1 inline-flex items-center gap-1 text-[11px] px-1.5 py-0.5 rounded bg-warn-bg text-warn-text">
                <span>🏖</span>
                <span>{availabilityReasonLabel(r.availCurrent.reason)}{r.availCurrent.endDate ? ` · bis ${formatDate(r.availCurrent.endDate)}` : ''}</span>
              </div>
            ) : r.availNext ? (
              <div className="mt-1 text-[11px] text-ink-tertiary">
                🏖 {availabilityReasonLabel(r.availNext.reason)} ab {formatDate(r.availNext.startDate)}
              </div>
            ) : null}
          </div>
        )
      },
    },
    {
      key: 'injuryAction',
      label: '',
      sortable: false,
      render: (r) => (
        <div className="flex justify-end">
          <RowMenu label={`Aktionen für ${r.firstName} ${r.lastName}`}>
            <Link href={`/players/${r.id}`} className="menu-item">Profil öffnen</Link>
            {editable && (
              <Link href={`/players/${r.id}/edit`} className="menu-item">Stammdaten bearbeiten</Link>
            )}
            <div className="menu-sep" />
            {editable && (
              <PlayerAvailabilityAction variant="menu" playerId={r.id} playerName={`${r.firstName} ${r.lastName}`} />
            )}
            <PlayerInjuryAction
              variant="menu"
              playerId={r.id}
              playerName={`${r.firstName} ${r.lastName}`}
              status={r.status}
            />
          </RowMenu>
        </div>
      ),
    },
  ]
  // Spalten ohne einen einzigen Wert blenden wir aus: weniger „—“, mehr Übersicht.
  const hasSub = rows.some((r) => r.subTeam)
  const hasTg = rows.some((r) => r.trainingGroup)
  const hasCorner = rows.some((r) => r.cornerRoles.length > 0)
  const hasScore = rows.some((r) => r.coachScore != null)
  const columns = allColumns.filter((c) => {
    if (c.key === 'subTeam') return showSub && hasSub
    if (c.key === 'trainingGroup') return showTg && hasTg
    if (c.key === 'corner') return hasCorner
    if (c.key === 'coachScore') return showScore && hasScore
    return true
  })
  const moreFilters = [corner, sub, tg, year].filter(Boolean).length

  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-3 items-center">
        <input
          className="input max-w-[220px]"
          placeholder="Name suchen…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <button
          type="button"
          onClick={() => setOnlyAttention((v) => !v)}
          className={`btn text-xs ${onlyAttention ? 'bg-danger-bg text-danger-text' : ''}`}
          title="Nur markierte Spielerinnen (zu klären) anzeigen"
        >
          ⚠ Zu klären{attentionCount > 0 && ` (${attentionCount})`}
        </button>
        <select className="select max-w-[170px]" value={pos} onChange={(e) => setPos(e.target.value)}>
          {POSITION_OPTS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <select className="select max-w-[190px]" value={stat} onChange={(e) => setStat(e.target.value)}>
          {STATUS_OPTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        {(birthYears.length > 1 || cornerJobs.length > 0 || (showSub && subTeams.length > 0) || (showTg && trainingGroups.length > 0)) && (
          <button
            type="button"
            className={`btn text-xs ${moreFilters > 0 ? 'border-accent/50 text-accent-light' : ''}`}
            onClick={() => setShowFilters((v) => !v)}
            aria-expanded={showFilters}
          >
            Weitere Filter{moreFilters > 0 && ` (${moreFilters})`} {showFilters ? '▴' : '▾'}
          </button>
        )}
        <span className="text-xs text-ink-secondary ml-auto">
          {filtered.length} von {rows.length}
        </span>
        <button
          type="button"
          className="icon-btn hidden md:inline-flex"
          onClick={toggleCompact}
          title={compact ? 'Komfortable Zeilen' : 'Kompakte Zeilen'}
          aria-label={compact ? 'Komfortable Zeilen' : 'Kompakte Zeilen'}
          aria-pressed={compact}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            {compact
              ? <path d="M4 6h16M4 12h16M4 18h16" />
              : <path d="M4 5h16M4 9h16M4 13h16M4 17h16M4 21h16" />}
          </svg>
        </button>
        {showFilters && (
          <div className="w-full flex flex-wrap gap-2">
            {birthYears.length > 1 && (
              <select className="select max-w-[150px]" value={year} onChange={(e) => setYear(e.target.value)}>
                <option value="">Alle Jahrgänge</option>
                {birthYears.map((y) => <option key={y} value={String(y)}>Jahrgang {y}</option>)}
              </select>
            )}
            {cornerJobs.length > 0 && (
              <select className="select max-w-[190px]" value={corner} onChange={(e) => setCorner(e.target.value)}>
                <option value="">Alle Eckenjobs</option>
                <optgroup label="Offensiv">
                  {cornerJobs.filter((j) => j.side === 'OFFENSE').map((j) => <option key={j.id} value={j.id}>{j.name}</option>)}
                </optgroup>
                <optgroup label="Defensiv">
                  {cornerJobs.filter((j) => j.side === 'DEFENSE').map((j) => <option key={j.id} value={j.id}>{j.name}</option>)}
                </optgroup>
              </select>
            )}
            {showSub && subTeams.length > 0 && (
              <select className="select max-w-[170px]" value={sub} onChange={(e) => setSub(e.target.value)}>
                <option value="">Alle Unterteams</option>
                {subTeams.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            )}
            {showTg && trainingGroups.length > 0 && (
              <select className="select max-w-[160px]" value={tg} onChange={(e) => setTg(e.target.value)}>
                <option value="">Alle Trainingsgr.</option>
                {trainingGroups.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            )}
          </div>
        )}
      </div>

      {selected.size > 0 && (
        <div className="card mb-3 bg-bg-secondary">
          <div className="flex flex-wrap gap-4 items-end">
            <div className="text-sm font-medium">{selected.size} ausgewählt</div>
            <button type="button" className="btn" onClick={() => setSelected(new Set())}>
              Auswahl aufheben
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setShowLineup(true)}>
              Aufstellung erstellen
            </button>
            <div>
              <label className="label">Position setzen</label>
              <div className="flex gap-1">
                <select className="select" value={bulkPos} onChange={(e) => setBulkPos(e.target.value)}>
                  {POSITIONS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                </select>
                <button type="button" className="btn" disabled={bulkBusy} onClick={() => bulk('setPosition', bulkPos)}>
                  Übernehmen
                </button>
              </div>
            </div>
            <div>
              <label className="label">Unterteam setzen</label>
              <div className="flex gap-1">
                <input className="input max-w-[140px]" placeholder="z.B. wU12.1" value={bulkSub} onChange={(e) => setBulkSub(e.target.value)} />
                <button type="button" className="btn" disabled={bulkBusy} onClick={() => bulk('setSubTeam', bulkSub)}>
                  Übernehmen
                </button>
              </div>
            </div>
            <div>
              <label className="label">Trainingsgruppe setzen</label>
              <div className="flex gap-1">
                <input
                  className="input max-w-[120px]"
                  list="bulk-training-groups"
                  placeholder="TG 1"
                  value={bulkTg}
                  onChange={(e) => setBulkTg(e.target.value)}
                />
                <datalist id="bulk-training-groups">
                  {TRAINING_GROUPS.map((g) => <option key={g} value={g} />)}
                </datalist>
                <button type="button" className="btn" disabled={bulkBusy} onClick={() => bulk('setTrainingGroup', bulkTg)}>
                  Übernehmen
                </button>
              </div>
            </div>
            {moveTargets.length > 0 && (
              <div>
                <label className="label">In Mannschaft verschieben</label>
                <div className="flex gap-1">
                  <select className="select" value={bulkTeam} onChange={(e) => setBulkTeam(e.target.value)}>
                    <option value="">Mannschaft wählen …</option>
                    {moveTargets.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                  </select>
                  <button
                    type="button"
                    className="btn"
                    disabled={bulkBusy || !bulkTeam}
                    onClick={() => bulk('setTeam', bulkTeam)}
                  >
                    Verschieben
                  </button>
                </div>
              </div>
            )}
            {addTargets.length > 0 && (
              <div>
                <label className="label">Zusätzlich in Mannschaft</label>
                <div className="flex gap-1">
                  <select className="select" value={bulkAdd} onChange={(e) => setBulkAdd(e.target.value)}>
                    <option value="">Mannschaft wählen …</option>
                    {addTargets.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                  </select>
                  <button type="button" className="btn" disabled={bulkBusy || !bulkAdd} onClick={() => bulk('addTeam', bulkAdd)}>
                    Aufnehmen
                  </button>
                </div>
              </div>
            )}
            {teamId && rows.some((r) => r.isExtra && selected.has(r.id)) && (
              <div>
                <label className="label">Nur aus dieser Mannschaft</label>
                <button type="button" className="btn" disabled={bulkBusy} onClick={() => bulk('removeTeam', teamId)}>
                  Herausnehmen
                </button>
              </div>
            )}
            <div>
              <label className="label">Archivieren – Grund</label>
              <div className="flex gap-1">
                <select className="select" value={bulkReason} onChange={(e) => setBulkReason(e.target.value)}>
                  {BULK_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
                <button type="button" className="btn btn-primary" disabled={bulkBusy} onClick={() => bulk('archive', undefined, bulkReason)}>
                  Archivieren
                </button>
              </div>
            </div>
            <div>
              <label className="label">Endgültig löschen</label>
              <div className="flex gap-1">
                <button
                  type="button"
                  className="btn"
                  disabled={bulkBusy}
                  title="Spielerinnen und alle verknüpften Daten unwiderruflich löschen"
                  onClick={() => bulk('delete')}
                >
                  Endgültig löschen
                </button>
              </div>
            </div>
          </div>
          {bulkMsg && <p className="text-sm text-success-text mt-2">{bulkMsg}</p>}
        </div>
      )}

      <SortableTable
        columns={columns}
        rows={filtered}
        rowKey={(r) => r.id}
        initialSort={{ key: 'name', dir: 'asc' }}
        onRowClick={(r) => router.push(`/players/${r.id}`)}
        rowClassName={(r) => (r.needsAttention ? 'bg-danger-bg/40 hover:!bg-danger-bg/60' : '')}
        emptyText="Keine Spielerinnen für diese Filter."
        compact={compact}
      />

      {showLineup && (
        <LineupEditor
          teamId={teamId}
          squad={
            rows
              .filter((r) => selected.has(r.id))
              .map((r): SquadPlayer => ({
                id: r.id,
                name: `${r.firstName} ${r.lastName}`,
                jersey: r.jersey,
                position: r.position,
                isCaptain: r.isCaptain,
                subTeam: r.subTeam,
              }))
          }
          roster={rows
            .filter((r) => r.status !== 'INACTIVE')
            .map((r): SquadPlayer => ({
              id: r.id,
              name: `${r.firstName} ${r.lastName}`,
              jersey: r.jersey,
              position: r.position,
              isCaptain: r.isCaptain,
              subTeam: r.subTeam,
            }))}
          onClose={() => setShowLineup(false)}
        />
      )}
    </div>
  )
}
