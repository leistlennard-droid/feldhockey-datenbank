'use client'

import { useState, type ReactNode } from 'react'

// Kartenkopf mit Titel + Button, der einen Bereich (z.B. ein Formular) auf- und
// zuklappt. Hält Seiten ruhig: Formulare erscheinen erst, wenn man sie braucht.
export function Disclosure({
  title,
  openLabel,
  closeLabel = 'Schließen',
  defaultOpen = false,
  children,
}: {
  title: ReactNode
  openLabel: string
  closeLabel?: string
  defaultOpen?: boolean
  children: ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-3">
        <h3 className="section-title mb-0">{title}</h3>
        <button
          type="button"
          className={open ? 'btn btn-ghost text-xs' : 'btn btn-primary text-xs'}
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
        >
          {open ? closeLabel : openLabel}
        </button>
      </div>
      {open && <div className="mb-4 rounded-lg border border-border-tertiary bg-bg-secondary/50 p-3">{children}</div>}
    </div>
  )
}
