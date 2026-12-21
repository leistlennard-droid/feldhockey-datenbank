'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { SortableTable, type Column } from '@/components/SortableTable'
import { availabilityReasonLabel, formatDate } from '@/lib/labels'

const REASON_ICON: Record<string, string> = {
  URLAUB: '🏖', LK_FAHRT: '🚌', ARBEIT: '💼', SCHULE: '🎓', SONSTIGES: '📌',
}

export type AvailTableRow = {
  id: string
  playerId: string
  playerName: string
  reason: string
  startDate: string // yyyy-mm-dd
  endDate: string | null
  note: string | null
  current: boolean
}

export function AvailabilityTable({ rows, editable }: { rows: AvailTableRow[]; editable: boolean }) {
  const router = useRouter()

  async function remove(id: string) {
    if (!confirm('Diese Abwesenheit löschen?')) return
    const res = await fetch(`/api/availability/${id}`, { method: 'DELETE' })
    if (res.ok) router.refresh()
  }

  const columns: Column<AvailTableRow>[] = [
    {
      key: 'name',
      label: 'Spielerin',
      value: (r) => r.playerName,
      render: (r) => (
        <Link href={`/players/${r.playerId}`} className="font-medium hover:text-accent" onClick={(e) => e.stopPropagation()}>
          {r.playerName}
        </Link>
      ),
    },
    {
      key: 'reason',
      label: 'Grund',
      value: (r) => availabilityReasonLabel(r.reason),
      render: (r) => (
        <span className="whitespace-nowrap">
          <span className="pill">{REASON_ICON[r.reason] ?? '📌'} {availabilityReasonLabel(r.reason)}</span>
          {r.current && <span className="pill pill-warn text-[10px] ml-2">läuft</span>}
        </span>
      ),
    },
    {
      key: 'period',
      label: 'Zeitraum',
      value: (r) => r.startDate,
      render: (r) => (
        <span className="text-ink-secondary whitespace-nowrap">
          {formatDate(r.startDate)}{r.endDate && r.endDate !== r.startDate ? ` – ${formatDate(r.endDate)}` : ''}
        </span>
      ),
    },
    {
      key: 'note',
      label: 'Notiz',
      value: (r) => r.note ?? '',
      render: (r) => <span className="text-ink-tertiary">{r.note ?? '—'}</span>,
    },
    ...(editable
      ? [{
          key: 'actions',
          label: '',
          sortable: false,
          render: (r: AvailTableRow) => (
            <button className="btn text-xs" onClick={(e) => { e.stopPropagation(); remove(r.id) }}>×</button>
          ),
        } as Column<AvailTableRow>]
      : []),
  ]

  return (
    <SortableTable
      columns={columns}
      rows={rows}
      rowKey={(r) => r.id}
      initialSort={{ key: 'period', dir: 'asc' }}
      emptyText="Keine Einträge."
    />
  )
}
