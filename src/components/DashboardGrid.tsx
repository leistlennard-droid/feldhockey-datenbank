'use client'

import { useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'

type Widget = { key: string; label: string; desc: string; node: ReactNode; wide?: boolean }
type Layout = { order: string[]; hidden: string[] }

// Dashboard aus Bausteinen: jede Person blendet ein/aus und sortiert selbst.
export function DashboardGrid({ widgets, layout }: { widgets: Widget[]; layout: Layout }) {
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [order, setOrder] = useState(layout.order)
  const [hidden, setHidden] = useState(new Set(layout.hidden))
  const [busy, setBusy] = useState(false)

  const byKey = new Map(widgets.map((w) => [w.key, w]))
  const ordered = order.map((k) => byKey.get(k)).filter((w): w is Widget => !!w)
  const visible = ordered.filter((w) => !hidden.has(w.key) && w.node)

  function move(key: string, dir: -1 | 1) {
    setOrder((o) => {
      const i = o.indexOf(key)
      const j = i + dir
      if (i < 0 || j < 0 || j >= o.length) return o
      const n = [...o]
      ;[n[i], n[j]] = [n[j], n[i]]
      return n
    })
  }
  function toggle(key: string) {
    setHidden((h) => {
      const n = new Set(h)
      if (n.has(key)) n.delete(key)
      else n.add(key)
      return n
    })
  }
  async function save(reset = false) {
    setBusy(true)
    const res = await fetch('/api/account/dashboard', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(reset ? { reset: true } : { order, hidden: Array.from(hidden) }),
    })
    setBusy(false)
    if (res.ok) {
      const l: Layout = await res.json()
      setOrder(l.order)
      setHidden(new Set(l.hidden))
      setEditing(false)
      router.refresh()
    }
  }

  return (
    <div>
      <div className="flex justify-end -mt-2 mb-3">
        {!editing && (
          <button type="button" className="btn btn-ghost text-xs" onClick={() => setEditing(true)}>
            Dashboard anpassen
          </button>
        )}
      </div>

      {editing && (
        <div className="card mb-4 border-accent/40">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="section-title mb-0">Dashboard anpassen</h3>
            <div className="flex gap-2">
              <button type="button" className="btn text-xs" disabled={busy} onClick={() => save(true)}>
                Vorlage meiner Rolle
              </button>
              <button type="button" className="btn text-xs" onClick={() => { setOrder(layout.order); setHidden(new Set(layout.hidden)); setEditing(false) }}>
                Abbrechen
              </button>
              <button type="button" className="btn btn-primary text-xs" disabled={busy} onClick={() => save(false)}>
                Speichern
              </button>
            </div>
          </div>
          <ul className="divide-y divide-border-tertiary">
            {ordered.map((w, i) => (
              <li key={w.key} className="flex items-center gap-3 py-2">
                <label className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer">
                  <input type="checkbox" checked={!hidden.has(w.key)} onChange={() => toggle(w.key)} />
                  <span className="min-w-0">
                    <span className={`block text-sm font-medium ${hidden.has(w.key) ? 'text-ink-tertiary' : ''}`}>{w.label}</span>
                    <span className="block text-xs text-ink-tertiary truncate">{w.desc}</span>
                  </span>
                </label>
                <button type="button" className="icon-btn" disabled={i === 0} onClick={() => move(w.key, -1)} aria-label={`${w.label} nach oben`}>↑</button>
                <button type="button" className="icon-btn" disabled={i === ordered.length - 1} onClick={() => move(w.key, 1)} aria-label={`${w.label} nach unten`}>↓</button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-4 items-start">
        {visible.map((w) => (
          <div key={w.key} className={w.wide ? 'md:col-span-2' : ''}>
            {w.node}
          </div>
        ))}
      </div>
      {visible.length === 0 && (
        <p className="text-sm text-ink-tertiary text-center py-8">Alle Bausteine ausgeblendet. Über „Dashboard anpassen“ wieder einblenden.</p>
      )}
    </div>
  )
}
