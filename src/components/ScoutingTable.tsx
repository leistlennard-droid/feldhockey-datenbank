'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  COACH_ROLES,
  coachRoleLabel,
  positionShort,
  formatDate,
  scoutingStatusLabel,
  scoutingTierLabel,
  scoutingPriorityLabel,
  scoutingRecommendationLabel,
  POSITIONS,
  SCOUTING_TIERS,
} from '@/lib/labels'
import { SortableTable, type Column } from '@/components/SortableTable'

const STATUS_OPTS = [
  ['', 'Alle Status'],
  ['OBSERVING', 'Beobachten'],
  ['CONTACT', 'Kontakt'],
  ['TALKING', 'Gespräch'],
  ['OFFER_MADE', 'Angebot'],
  ['SIGNED', 'Verpflichtet'],
  ['REJECTED', 'Abgelehnt'],
  ['ARCHIVED', 'Archiviert'],
] as const

const TIER_OPTS = [['', 'Alle Tiers'], ...SCOUTING_TIERS] as const
const POSITION_OPTS = [{ value: '', label: 'Alle Positionen' }, ...POSITIONS]

export type ScoutingRow = {
  id: string
  name: string
  currentClub: string
  position: string
  age: number | null
  reports: number
  fitScore: number | null
  status: string
  tier: string | null
  priority: number
  avgRating: number | null
  lastSeen: string | null
  recommendation: string | null
  need: 'hoch' | 'mittel' | 'gering'
  boardRank: number
  coachRole: string | null
  license: string | null
  targetTeam: string | null
  availableFrom: string | null // yyyy-mm-dd
  team: string | null // Anzeigename der Mannschaft, null = nicht zugeordnet
}

const statusColor: Record<string, string> = {
  OBSERVING: 'pill',
  CONTACT: 'pill pill-warn',
  TALKING: 'pill pill-info',
  OFFER_MADE: 'pill pill-success',
  SIGNED: 'pill pill-success',
  REJECTED: 'pill pill-danger',
  ARCHIVED: 'pill',
}
const tierColor: Record<string, string> = {
  SOFORT: 'pill pill-success',
  PERSPEKTIVE: 'pill pill-info',
  BEOBACHTEN: 'pill',
}
const needColor: Record<string, string> = {
  hoch: 'pill pill-danger',
  mittel: 'pill pill-warn',
  gering: 'pill',
}

export function ScoutingTable({ rows, showTeam = false, staff = false }: { rows: ScoutingRow[]; showTeam?: boolean; staff?: boolean }) {
  const router = useRouter()
  const [q, setQ] = useState('')
  const [pos, setPos] = useState('')
  const [stat, setStat] = useState('')
  const [tier, setTier] = useState('')

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return rows.filter((r) => {
      if (needle && !`${r.name} ${r.currentClub}`.toLowerCase().includes(needle)) return false
      if (pos && (staff ? r.coachRole : r.position) !== pos) return false
      if (stat && r.status !== stat) return false
      if (tier && (r.tier ?? '') !== tier) return false
      return true
    })
  }, [rows, q, pos, stat, tier, staff])

  const staffColumns: Column<ScoutingRow>[] = [
    { key: 'role', label: 'Rolle', value: (r) => coachRoleLabel(r.coachRole), render: (r) => <span className="whitespace-nowrap">{coachRoleLabel(r.coachRole)}</span> },
    { key: 'license', label: 'Lizenz', value: (r) => r.license ?? '', render: (r) => r.license ?? '—' },
    { key: 'target', label: 'Vorgesehen für', value: (r) => r.targetTeam ?? '', render: (r) => r.targetTeam ?? '—' },
    { key: 'from', label: 'Verfügbar ab', value: (r) => r.availableFrom, render: (r) => <span className="whitespace-nowrap">{r.availableFrom ? formatDate(r.availableFrom) : '—'}</span> },
  ]

  const columns: Column<ScoutingRow>[] = [
    {
      key: 'board',
      label: 'Tier / Prio',
      value: (r) => r.boardRank,
      render: (r) => (
        <span className="whitespace-nowrap">
          <span className={tierColor[r.tier ?? ''] ?? 'pill'}>{scoutingTierLabel(r.tier)}</span>{' '}
          <span className="text-[11px] text-ink-secondary">P{r.priority}</span>
        </span>
      ),
    },
    {
      key: 'name',
      label: 'Name',
      value: (r) => r.name,
      render: (r) => (
        <Link
          href={`/${staff ? 'trainer' : 'scouting'}/${r.id}`}
          className="font-medium hover:text-accent"
          onClick={(e) => e.stopPropagation()}
        >
          {r.name}
        </Link>
      ),
    },
    ...(showTeam
      ? [
          {
            key: 'team',
            label: 'Mannschaft',
            value: (r: ScoutingRow) => r.team ?? '',
            render: (r: ScoutingRow) =>
              r.team ? (
                <span className="text-xs whitespace-nowrap">{r.team}</span>
              ) : (
                <span className="pill pill-warn text-[10px] whitespace-nowrap">nicht zugeordnet</span>
              ),
          } as Column<ScoutingRow>,
        ]
      : []),
    { key: 'club', label: 'Verein', value: (r) => r.currentClub, render: (r) => r.currentClub },
    ...(staff ? staffColumns : [{
      key: 'pos',
      label: 'Pos.',
      value: (r) => r.position,
      render: (r) => (
        <span className="whitespace-nowrap">
          <span className="text-xs">{positionShort(r.position)}</span>{' '}
          <span className={`${needColor[r.need]} text-[10px]`} title="Kaderbedarf auf dieser Position">
            {r.need}
          </span>
        </span>
      ),
    } as Column<ScoutingRow>]),
    { key: 'age', label: 'Alter', align: 'right', value: (r) => r.age, render: (r) => r.age ?? '—' },
    {
      key: 'avg',
      label: 'Ø',
      align: 'right',
      value: (r) => r.avgRating,
      render: (r) => <span className="font-medium">{r.avgRating != null ? r.avgRating.toFixed(1) : '—'}</span>,
    },
    { key: 'reports', label: 'Rep.', align: 'right', value: (r) => r.reports, render: (r) => r.reports },
    {
      key: 'last',
      label: 'zuletzt',
      value: (r) => r.lastSeen ?? '',
      render: (r) => <span className="text-xs text-ink-secondary">{r.lastSeen ?? '—'}</span>,
    },
    {
      key: 'rec',
      label: 'Empf.',
      value: (r) => r.recommendation ?? '',
      render: (r) => <span className="text-xs">{r.recommendation ? scoutingRecommendationLabel(r.recommendation) : '—'}</span>,
    },
    { key: 'fit', label: 'Fit', align: 'right', value: (r) => r.fitScore, render: (r) => <span className="font-medium">{r.fitScore ?? '—'}</span> },
    {
      key: 'status',
      label: 'Status',
      value: (r) => r.status,
      render: (r) => <span className={statusColor[r.status] ?? 'pill'}>{scoutingStatusLabel(r.status)}</span>,
    },
  ]
  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-3 items-center">
        <input
          className="input max-w-[220px]"
          placeholder="Name oder Verein suchen…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select className="select max-w-[150px]" value={tier} onChange={(e) => setTier(e.target.value)}>
          {TIER_OPTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <select className="select max-w-[150px]" value={pos} onChange={(e) => setPos(e.target.value)}>
          {staff ? (
            <>
              <option value="">Alle Rollen</option>
              {COACH_ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </>
          ) : (
            POSITION_OPTS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)
          )}
        </select>
        <select className="select max-w-[150px]" value={stat} onChange={(e) => setStat(e.target.value)}>
          {STATUS_OPTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <span className="text-xs text-ink-secondary ml-auto">
          {filtered.length} von {rows.length}
        </span>
      </div>
      <SortableTable
        columns={columns}
        rows={filtered}
        rowKey={(r) => r.id}
        initialSort={{ key: 'board', dir: 'asc' }}
        onRowClick={(r) => router.push(`/${staff ? 'trainer' : 'scouting'}/${r.id}`)}
        emptyText={staff ? 'Keine Kandidaten für diese Filter.' : 'Keine Targets für diese Filter.'}
      />
    </div>
  )
}
