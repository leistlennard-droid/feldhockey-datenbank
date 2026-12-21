'use client'

import { useMemo, useState, type ReactNode } from 'react'

export type Column<T> = {
  key: string
  label: ReactNode
  align?: 'left' | 'right' | 'center'
  sortable?: boolean
  // auf schmalen Bildschirmen ausblenden (Nebeninfos), ab md sichtbar
  hideOnMobile?: boolean
  // Wert, nach dem sortiert wird (null/undefined landen immer am Ende)
  value?: (row: T) => string | number | null | undefined
  render: (row: T) => ReactNode
}

type Props<T> = {
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T) => string
  initialSort?: { key: string; dir: 'asc' | 'desc' }
  onRowClick?: (row: T) => void
  rowClassName?: (row: T) => string
  emptyText?: string
  compact?: boolean
}

export function SortableTable<T>({
  columns,
  rows,
  rowKey,
  initialSort,
  onRowClick,
  rowClassName,
  emptyText = 'Keine Einträge.',
  compact = false,
}: Props<T>) {
  const [sortKey, setSortKey] = useState<string | null>(initialSort?.key ?? null)
  const [dir, setDir] = useState<'asc' | 'desc'>(initialSort?.dir ?? 'asc')

  const sorted = useMemo(() => {
    if (!sortKey) return rows
    const col = columns.find((c) => c.key === sortKey)
    if (!col?.value) return rows
    const factor = dir === 'asc' ? 1 : -1
    return [...rows].sort((ra, rb) => {
      const a = col.value!(ra)
      const b = col.value!(rb)
      const aEmpty = a == null || a === ''
      const bEmpty = b == null || b === ''
      if (aEmpty && bEmpty) return 0
      if (aEmpty) return 1 // leere Werte immer ans Ende
      if (bEmpty) return -1
      if (typeof a === 'number' && typeof b === 'number') return (a - b) * factor
      return String(a).localeCompare(String(b), 'de', { numeric: true }) * factor
    })
  }, [rows, columns, sortKey, dir])

  function toggle(key: string) {
    if (sortKey === key) {
      setDir(dir === 'asc' ? 'desc' : 'asc')
    } else {
      setSortKey(key)
      setDir('asc')
    }
  }

  const alignClass = (a?: string) =>
    a === 'right' ? 'text-right' : a === 'center' ? 'text-center' : 'text-left'

  // Ohne Zeilen keine leere Tabelle mit Kopfzeile, sondern ein ruhiger Hinweis.
  if (sorted.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border-strong bg-bg-base/60 px-4 py-8 text-center text-sm text-ink-secondary">
        {emptyText}
      </div>
    )
  }

  return (
    <div className="overflow-x-auto -mx-4 px-4 md:mx-0 md:px-0">
    <table className={`table-list md:min-w-[560px] ${compact ? 'table-compact' : ''}`}>
      <thead>
        <tr>
          {columns.map((c) => {
            const sortable = c.sortable !== false && !!c.value
            const active = sortKey === c.key
            return (
              <th
                key={c.key}
                className={`${alignClass(c.align)} ${c.hideOnMobile ? 'hidden md:table-cell' : ''} ${sortable ? 'group cursor-pointer select-none hover:text-ink-primary' : ''}`}
                onClick={sortable ? () => toggle(c.key) : undefined}
                aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}
              >
                <span className="inline-flex items-center gap-1">
                  {c.label}
                  {sortable && (
                    <span className={`text-[10px] ${active ? 'text-ink-secondary' : 'text-ink-tertiary opacity-0 group-hover:opacity-100 transition-opacity'}`}>
                      {active ? (dir === 'asc' ? '▲' : '▼') : '↕'}
                    </span>
                  )}
                </span>
              </th>
            )
          })}
        </tr>
      </thead>
      <tbody>
        {sorted.map((row) => (
          <tr
            key={rowKey(row)}
            className={`group/row ${onRowClick ? 'hover:bg-bg-secondary cursor-pointer' : ''} ${rowClassName?.(row) ?? ''}`}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
          >
            {columns.map((c) => (
              <td key={c.key} className={`${alignClass(c.align)} ${c.hideOnMobile ? 'hidden md:table-cell' : ''}`}>
                {c.render(row)}
              </td>
            ))}
          </tr>
        ))}
        {sorted.length === 0 && (
          <tr>
            <td colSpan={columns.length} className="text-center text-ink-secondary py-4">
              {emptyText}
            </td>
          </tr>
        )}
      </tbody>
    </table>
    </div>
  )
}
