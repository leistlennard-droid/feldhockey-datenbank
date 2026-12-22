'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { COACH_ROLE_VALUES, coachRoleLabel, coachTalkKindLabel, formatDate } from '@/lib/labels'
import { SortableTable, type Column } from '@/components/SortableTable'

export type CoachRow = {
  id: string
  name: string
  sortName: string // Nachname zuerst
  role: string | null
  teams: string[]
  license: string | null
  lastTalk: { date: string; kind: string } | null // date = yyyy-mm-dd
  open: number
  overdue: number
}

const roleRank = (r: string | null) => {
  const i = COACH_ROLE_VALUES.findIndex((v) => v === r)
  return i < 0 ? null : i
}

const columns: Column<CoachRow>[] = [
  {
    key: 'name',
    label: 'Name',
    value: (r) => r.sortName,
    render: (r) => (
      <>
        <Link href={`/trainer/${r.id}`} className="font-medium hover:text-accent" onClick={(e) => e.stopPropagation()}>
          {r.name}
        </Link>
        {/* Handy: Rolle und Mannschaft unter dem Namen statt eigener Spalten */}
        <div className="md:hidden text-xs text-ink-secondary">
          {[coachRoleLabel(r.role), r.teams.join(', ')].filter(Boolean).join(' · ')}
        </div>
      </>
    ),
  },
  { key: 'role', label: 'Rolle', hideOnMobile: true, value: (r) => roleRank(r.role), render: (r) => coachRoleLabel(r.role) },
  { key: 'team', label: 'Trainiert', hideOnMobile: true, value: (r) => r.teams.join(', '), render: (r) => r.teams.join(', ') || '—' },
  { key: 'license', label: 'Lizenz', hideOnMobile: true, value: (r) => r.license, render: (r) => r.license ?? '—' },
  {
    key: 'talk',
    label: 'Letztes Gespräch',
    hideOnMobile: true,
    value: (r) => r.lastTalk?.date,
    render: (r) =>
      r.lastTalk ? (
        <>
          {formatDate(r.lastTalk.date)} <span className="text-xs text-ink-secondary">{coachTalkKindLabel(r.lastTalk.kind)}</span>
        </>
      ) : (
        <span className="text-ink-tertiary">noch keins</span>
      ),
  },
  {
    key: 'open',
    label: 'Vereinbarungen',
    align: 'right',
    value: (r) => r.open,
    render: (r) =>
      r.open > 0 ? (
        <span className="inline-flex flex-wrap justify-end gap-1">
          <span className="pill">{r.open} offen</span>
          {r.overdue > 0 && <span className="pill pill-danger">{r.overdue} überfällig</span>}
        </span>
      ) : (
        <span className="text-ink-tertiary">—</span>
      ),
  },
]

// Trainerteam als sortierbare Liste, Standard: nach Rolle
export function CoachTable({ rows }: { rows: CoachRow[] }) {
  const router = useRouter()
  return (
    <SortableTable
      columns={columns}
      rows={rows}
      rowKey={(r) => r.id}
      initialSort={{ key: 'role', dir: 'asc' }}
      onRowClick={(r) => router.push(`/trainer/${r.id}`)}
      emptyText="Noch niemand im Trainerteam. Lege die Trainer deines Vereins an oder übernimm Kandidaten aus ihrem Profil."
    />
  )
}
