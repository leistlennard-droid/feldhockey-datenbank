'use client'

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

// Kompaktes „…“-Menü für Zeilen-Aktionen. Das Panel wird per Portal mit fester
// Position gerendert, damit es nicht von scrollenden Tabellen abgeschnitten
// wird. Die Einträge bleiben gemountet (nur ausgeblendet), damit Dialoge, die
// ein Eintrag öffnet, nach dem Schließen des Menüs offen bleiben.
export function RowMenu({ children, label = 'Aktionen' }: { children: ReactNode; label?: string }) {
  const [open, setOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [pos, setPos] = useState<CSSProperties>({})
  const btnRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => setMounted(true), [])

  useEffect(() => {
    if (!open) return
    function onDoc(e: MouseEvent) {
      const t = e.target as Node
      if (btnRef.current?.contains(t) || panelRef.current?.contains(t)) return
      setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    // Scroll-Ereignisse direkt nach dem Öffnen (z. B. vom Antippen) ignorieren.
    const openedAt = Date.now()
    function close() {
      if (Date.now() - openedAt < 250) return
      setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [open])

  function toggle(e: React.MouseEvent) {
    e.stopPropagation()
    if (open) return setOpen(false)
    const r = btnRef.current!.getBoundingClientRect()
    const right = Math.max(8, window.innerWidth - r.right)
    const spaceBelow = window.innerHeight - r.bottom
    setPos(
      spaceBelow < 260
        ? { position: 'fixed', right, bottom: window.innerHeight - r.top + 6 }
        : { position: 'fixed', right, top: r.bottom + 6 },
    )
    setOpen(true)
  }

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className={`icon-btn align-middle ${open ? 'bg-bg-secondary text-ink-primary' : ''}`}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggle}
      >
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <circle cx="3" cy="8" r="1.5" />
          <circle cx="8" cy="8" r="1.5" />
          <circle cx="13" cy="8" r="1.5" />
        </svg>
      </button>
      {mounted &&
        createPortal(
          <div
            ref={panelRef}
            role="menu"
            style={pos}
            className={`${open ? 'block' : 'hidden'} z-[55] min-w-[240px] menu-panel`}
            // Capture-Phase: schließt das Menü auch dann, wenn ein Eintrag
            // die Weitergabe des Klicks stoppt.
            onClickCapture={() => setOpen(false)}
            onClick={(e) => e.stopPropagation()}
          >
            {children}
          </div>,
          document.body,
        )}
    </>
  )
}
