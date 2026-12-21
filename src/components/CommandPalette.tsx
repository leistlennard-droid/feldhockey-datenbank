'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { groups } from '@/components/MainNav'

type PlayerHit = { id: string; name: string; sub: string; archived?: boolean }
type Item = {
  key: string
  section: 'Zuletzt' | 'Spielerinnen' | 'Scouting' | 'Aktionen' | 'Seiten'
  label: string
  sub?: string
  href: string
  chips?: { label: string; href: string }[]
}

const RECENT_KEY = 'hub.recentPlayers'

// Vom Profil aufgerufen: merkt sich die zuletzt geöffneten Spielerinnen (nur lokal im Browser)
export function rememberPlayer(p: PlayerHit) {
  try {
    const list: PlayerHit[] = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]')
    const next = [p, ...list.filter((x) => x.id !== p.id)].slice(0, 6)
    localStorage.setItem(RECENT_KEY, JSON.stringify(next))
  } catch {}
}

const ACTIONS: { label: string; href: string; keywords: string }[] = [
  { label: 'Spielerin anlegen', href: '/players/new', keywords: 'neu spielerin anlegen kader' },
  { label: 'Testtag erfassen', href: '/athletic/new', keywords: 'athletik test testtag sprint ift' },
  { label: 'Aufstellung erstellen', href: '/lineups', keywords: 'aufstellung spieltag lineup' },
  { label: 'Saisonplan / Trainingseinheit', href: '/training', keywords: 'training einheit saisonplan' },
  { label: 'Spielerin beobachten (Scouting)', href: '/scouting', keywords: 'scouting beobachten big board' },
]

function playerChips(id: string, medical: boolean, canEdit: boolean) {
  const chips = [{ label: 'Profil', href: `/players/${id}` }]
  if (canEdit) chips.push({ label: '+ Gespräch', href: `/players/${id}?tab=gespraeche&neu=gespraech` })
  if (canEdit) chips.push({ label: '+ Abwesenheit', href: `/players/${id}?tab=gesundheit&neu=abwesenheit` })
  if (medical) chips.push({ label: '+ Verletzung', href: `/players/${id}?tab=gesundheit&neu=verletzung` })
  return chips
}

export function CommandPalette({ isAdmin = false, hiddenHrefs = [] }: { isAdmin?: boolean; hiddenHrefs?: string[] }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<{ players: PlayerHit[]; scouting: PlayerHit[]; medical: boolean; canEdit: boolean }>({
    players: [], scouting: [], medical: false, canEdit: false,
  })
  const [recent, setRecent] = useState<PlayerHit[]>([])
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const [isMac, setIsMac] = useState(true)

  useEffect(() => {
    setMounted(true)
    setIsMac(/Mac|iPhone|iPad/.test(navigator.platform))
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    if (!open) return
    setQ('')
    setActive(0)
    try { setRecent(JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]')) } catch { setRecent([]) }
    setTimeout(() => inputRef.current?.focus(), 10)
    // Rechte für die Aktions-Chips einmal holen (leere Suche liefert nur die Flags)
  }, [open])

  // Suche mit kurzer Verzögerung
  useEffect(() => {
    if (!open) return
    const term = q.trim()
    if (term.length < 2) { setHits((h) => ({ ...h, players: [], scouting: [] })); return }
    const ctrl = new AbortController()
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: ctrl.signal })
        if (res.ok) setHits(await res.json())
      } catch {}
    }, 150)
    return () => { clearTimeout(t); ctrl.abort() }
  }, [q, open])

  const pages = useMemo(() => {
    const hide = new Set(hiddenHrefs)
    return groups(isAdmin)
      .flatMap((g) => g.items.filter((it) => !it.external && !hide.has(it.href)).map((it) => ({ ...it, group: g.label })))
  }, [isAdmin, hiddenHrefs])

  const items: Item[] = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const out: Item[] = []
    if (!needle) {
      recent.forEach((p) => out.push({ key: 'r' + p.id, section: 'Zuletzt', label: p.name, sub: p.sub, href: `/players/${p.id}` }))
      ACTIONS.forEach((a) => out.push({ key: 'a' + a.href, section: 'Aktionen', label: a.label, href: a.href }))
      return out
    }
    hits.players.forEach((p) =>
      out.push({
        key: 'p' + p.id, section: 'Spielerinnen', label: p.name + (p.archived ? ' (archiviert)' : ''), sub: p.sub,
        href: `/players/${p.id}`, chips: p.archived ? undefined : playerChips(p.id, hits.medical, hits.canEdit),
      }),
    )
    hits.scouting.forEach((p) =>
      out.push({ key: 's' + p.id, section: 'Scouting', label: p.name, sub: p.sub, href: `/scouting/${p.id}` }),
    )
    ACTIONS.filter((a) => (a.label + ' ' + a.keywords).toLowerCase().includes(needle)).forEach((a) =>
      out.push({ key: 'a' + a.href, section: 'Aktionen', label: a.label, href: a.href }),
    )
    pages
      .filter((p) => `${p.label} ${p.group} ${p.hint ?? ''}`.toLowerCase().includes(needle))
      .forEach((p) => out.push({ key: 'g' + p.href, section: 'Seiten', label: p.label, sub: p.group !== p.label ? p.group : undefined, href: p.href }))
    return out
  }, [q, hits, recent, pages])

  useEffect(() => { setActive(0) }, [items.length])

  const go = useCallback((href: string) => {
    setOpen(false)
    router.push(href)
  }, [router])

  function onInputKey(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(items.length - 1, a + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)) }
    else if (e.key === 'Enter' && items[active]) { e.preventDefault(); go(items[active].href) }
    else if (e.key === 'Escape') setOpen(false)
  }

  let lastSection = ''
  return (
    <>
      {/* Desktop: Suchfeld-Optik */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="hidden lg:inline-flex items-center gap-2 h-9 px-3 rounded-lg border border-border-tertiary bg-bg-input text-sm text-ink-tertiary hover:border-border-strong transition w-36 xl:w-52"
        aria-label="Suchen und Aktionen"
      >
        <SearchIcon />
        <span className="flex-1 text-left">Suchen …</span>
        <kbd className="hidden xl:inline text-[10px] font-medium text-ink-tertiary border border-border-tertiary rounded px-1.5 py-0.5">
          {isMac ? '⌘K' : 'Strg K'}
        </kbd>
      </button>
      {/* Handy: Symbol */}
      <button type="button" onClick={() => setOpen(true)} className="lg:hidden icon-btn w-10 h-10" aria-label="Suchen und Erfassen">
        <SearchIcon />
      </button>

      {mounted && open && createPortal(
        <div className="fixed inset-0 z-[70] bg-black/40 backdrop-blur-sm flex items-start justify-center p-3 md:p-4" onClick={() => setOpen(false)}>
          <div
            className="w-full max-w-xl mt-2 md:mt-24 rounded-2xl border border-border-tertiary bg-bg-elevated shadow-pop overflow-hidden"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="Suchen"
          >
            <div className="flex items-center gap-2 px-4 border-b border-border-tertiary">
              <SearchIcon />
              <input
                ref={inputRef}
                className="flex-1 h-14 bg-transparent outline-none text-base"
                placeholder="Spielerin, Seite oder Aktion …"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={onInputKey}
              />
              <button type="button" className="text-xs text-ink-tertiary hover:text-ink-primary" onClick={() => setOpen(false)}>
                Esc
              </button>
            </div>
            <div className="max-h-[60vh] overflow-y-auto p-2">
              {items.length === 0 && (
                <p className="px-3 py-6 text-sm text-ink-tertiary text-center">
                  {q.trim().length < 2 ? 'Tippe einen Namen …' : 'Nichts gefunden.'}
                </p>
              )}
              {items.map((it, i) => {
                const header = it.section !== lastSection ? it.section : null
                lastSection = it.section
                return (
                  <div key={it.key}>
                    {header && (
                      <div className="px-3 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-ink-tertiary">{header}</div>
                    )}
                    <div
                      className={`rounded-lg px-3 py-2 cursor-pointer ${i === active ? 'bg-bg-secondary' : ''}`}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => go(it.href)}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">{it.label}</span>
                        {it.sub && <span className="text-xs text-ink-tertiary truncate">{it.sub}</span>}
                      </div>
                      {it.chips && it.chips.length > 1 && (
                        <div className="flex flex-wrap gap-1.5 mt-1.5">
                          {it.chips.slice(1).map((c) => (
                            <button
                              key={c.href}
                              type="button"
                              className="text-[11px] px-2 py-0.5 rounded-full border border-border-tertiary bg-bg-input hover:border-accent hover:text-accent-light"
                              onClick={(e) => { e.stopPropagation(); go(c.href) }}
                            >
                              {c.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
            <div className="hidden md:flex gap-4 px-4 py-2 border-t border-border-tertiary text-[11px] text-ink-tertiary">
              <span>↑↓ auswählen</span><span>↵ öffnen</span><span>Esc schließen</span>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="10.5" cy="10.5" r="6" />
      <path d="m15 15 5 5" />
    </svg>
  )
}

// Im Profil eingebunden: merkt die Spielerin für „Zuletzt“
export function RememberPlayer(props: PlayerHit) {
  useEffect(() => { rememberPlayer(props) }, [props.id]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}
