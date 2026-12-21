'use client'

import { useEffect, useState } from 'react'

export function BirthdayBanner() {
  const [names, setNames] = useState<string[]>([])
  const [show, setShow] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    if (window.location.pathname === '/login') return

    // rotes App-Icon-Badge zurücksetzen (App wurde geöffnet)
    try {
      const navAny = navigator as any
      if ('clearAppBadge' in navAny) navAny.clearAppBadge().catch(() => {})
    } catch {}

    fetch('/api/birthdays/today')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d || !d.count) return
        const key = `bday-seen-${d.date}`
        if (localStorage.getItem(key) === '1') return
        setNames(d.names)
        setShow(true)
      })
      .catch(() => {})
  }, [])

  if (!show) return null

  return (
    <div className="mb-4 card flex flex-col sm:flex-row sm:items-center gap-2 text-sm border-l-4 border-l-accent">
      <span className="flex-1">
        🎂 <strong>Heute Geburtstag:</strong> {names.join(' · ')}
      </span>
      <button
        className="btn"
        onClick={() => {
          const d = new Date()
          const key = `bday-seen-${d.getDate()}.${d.getMonth() + 1}.`
          try {
            localStorage.setItem(key, '1')
          } catch {}
          setShow(false)
        }}
      >
        OK
      </button>
    </div>
  )
}
