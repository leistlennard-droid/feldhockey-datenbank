'use client'

import { useEffect, useState } from 'react'

type Row = {
  name: string
  age: number
  date: string
  weekday: string
  daysUntil: number
  today: boolean
}

export function UpcomingBirthdays({ alwaysShow = false }: { alwaysShow?: boolean }) {
  const [list, setList] = useState<Row[] | null>(null)

  useEffect(() => {
    fetch('/api/birthdays/upcoming')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setList(d?.list ?? []))
      .catch(() => setList([]))
  }, [])

  if (list === null || (list.length === 0 && !alwaysShow)) return null
  if (list.length === 0)
    return (
      <div className="card">
        <h3 className="section-title">Geburtstage</h3>
        <p className="text-sm text-ink-tertiary">Keine Geburtstage in den nächsten 7 Tagen.</p>
      </div>
    )

  return (
    <div className="card mb-4">
      <h3 className="section-title">🎂 Geburtstage · kommende Woche</h3>
      <div className="space-y-1.5">
        {list.map((b, i) => (
          <div
            key={i}
            className={`flex items-center justify-between text-sm ${b.today ? 'font-medium' : ''}`}
          >
            <span>
              {b.name} <span className="text-ink-tertiary">wird {b.age}</span>
            </span>
            <span className={b.today ? 'text-accent' : 'text-ink-secondary'}>
              {b.today ? 'heute' : `${b.weekday}, ${b.date}`}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
