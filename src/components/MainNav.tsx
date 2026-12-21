'use client'

import { useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

type Item = { href: string; label: string; external?: boolean; hint?: string }
type Group = { key: string; label: string; icon: ReactNode; items: Item[] }

const I = {
  home: <path d="M3 10.5 12 4l9 6.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  team: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3 20c.6-3.4 3-5.5 6-5.5s5.4 2.1 6 5.5" />
      <circle cx="17" cy="9" r="2.4" />
      <path d="M16 14.6c2.4.2 4.3 2 4.9 5.4" />
    </>
  ),
  training: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </>
  ),
  matchday: (
    <>
      <rect x="4" y="3.5" width="16" height="17" rx="2.5" />
      <path d="M4 12h16M12 3.5v17" />
      <circle cx="12" cy="12" r="2.6" />
    </>
  ),
  scouting: (
    <>
      <circle cx="10.5" cy="10.5" r="6" />
      <path d="m15 15 5.5 5.5" />
    </>
  ),
  more: (
    <>
      <circle cx="5" cy="12" r="1.4" />
      <circle cx="12" cy="12" r="1.4" />
      <circle cx="19" cy="12" r="1.4" />
    </>
  ),
}

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  )
}

export function groups(isAdmin: boolean): Group[] {
  return [
    { key: 'dash', label: 'Dashboard', icon: I.home, items: [{ href: '/dashboard', label: 'Dashboard' }] },
    {
      key: 'kader',
      label: 'Kader',
      icon: I.team,
      items: [
        { href: '/', label: 'Kader', hint: 'Alle Spielerinnen der Mannschaft' },
        { href: '/development', label: 'Entwicklung', hint: 'Verläufe & Fortschritt' },
        { href: '/compare', label: 'Vergleich', hint: 'Zwei Spielerinnen nebeneinander' },
        { href: '/conversations', label: 'Gespräche', hint: 'Gesprächsprotokolle' },
        { href: '/injuries', label: 'Verletzungen', hint: 'Ausfälle & Reha' },
        { href: '/availability', label: 'Abwesenheiten', hint: 'Urlaub, Arbeit, Schule' },
      ],
    },
    {
      key: 'training',
      label: 'Training',
      icon: I.training,
      items: [
        { href: '/training', label: 'Saisonplanung', hint: 'Phasen, Termine, Einheiten' },
        { href: '/training/uebungen', label: 'Übungs-Bibliothek' },
        { href: '/athletic', label: 'Athletik', hint: 'Testbatterie & Ergebnisse' },
      ],
    },
    { key: 'spieltag', label: 'Spieltag', icon: I.matchday, items: [{ href: '/lineups', label: 'Aufstellungen' }] },
    { key: 'scouting', label: 'Scouting', icon: I.scouting, items: [{ href: '/scouting', label: 'Scouting · Big Board' }] },
    {
      key: 'admin',
      label: 'Verwaltung',
      icon: I.more,
      items: [
        { href: '/teams', label: 'Mannschaften' },
        ...(isAdmin ? [{ href: '/admin', label: 'Benutzer' }] : []),
        ...(isAdmin ? [{ href: '/admin/permissions', label: 'Zugriffsrechte' }] : []),
        { href: '/account', label: 'Mein Konto' },
        { href: '/api/logout', label: 'Abmelden', external: true },
      ],
    },
  ]
}

function isActiveHref(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/' || pathname.startsWith('/players')
  return pathname === href || pathname.startsWith(href + '/')
}

function useGroups(isAdmin: boolean, hiddenHrefs: string[]) {
  const hide = new Set(hiddenHrefs)
  return groups(isAdmin)
    .map((g) => ({ ...g, items: g.items.filter((it) => !hide.has(it.href)) }))
    .filter((g) => g.items.length > 0)
}

function activeItemHref(pathname: string, items: Item[]): string | null {
  // längster Treffer gewinnt (/training/uebungen vor /training)
  const hits = items.filter((it) => !it.external && isActiveHref(pathname, it.href))
  hits.sort((a, b) => b.href.length - a.href.length)
  return hits[0]?.href ?? null
}

type NavProps = { isAdmin?: boolean; userName?: string | null; hiddenHrefs?: string[] }

// Desktop: horizontale Navigation mit Aktiv-Markierung und Ausklapp-Menüs
export function MainNav({ isAdmin = false, userName = null, hiddenHrefs = [] }: NavProps) {
  const pathname = usePathname() ?? '/'
  const [open, setOpen] = useState<string | null>(null)
  const GROUPS = useGroups(isAdmin, hiddenHrefs)

  useEffect(() => setOpen(null), [pathname])

  return (
    <nav className="hidden md:flex items-center gap-0.5 text-sm" aria-label="Hauptnavigation">
      {GROUPS.map((g) => {
        const activeHref = activeItemHref(pathname, g.items)
        const active = !!activeHref
        const base = `whitespace-nowrap px-3 h-9 inline-flex items-center gap-1 rounded-lg transition-colors ${
          active ? 'bg-bg-secondary text-ink-primary' : 'text-ink-secondary hover:text-ink-primary hover:bg-bg-secondary/60'
        }`
        if (g.items.length === 1) {
          const it = g.items[0]
          return (
            <Link key={g.key} href={it.href} className={base} aria-current={active ? 'page' : undefined}>
              {g.label}
            </Link>
          )
        }
        const isOpen = open === g.key
        return (
          <div
            key={g.key}
            className="relative"
            onMouseEnter={() => setOpen(g.key)}
            onMouseLeave={() => setOpen((cur) => (cur === g.key ? null : cur))}
          >
            <button
              type="button"
              className={base}
              onClick={() => setOpen(isOpen ? null : g.key)}
              aria-expanded={isOpen}
            >
              {g.key === 'admin' && userName ? userName : g.label}
              <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" className="opacity-60">
                <path d="M3 4.5l3 3 3-3" />
              </svg>
            </button>
            {isOpen && (
              // top-full + pt-1 = lückenlose Hover-Brücke (kein Schließen beim Rübergehen)
              <div className={`absolute top-full pt-1.5 z-40 ${g.key === 'admin' ? 'right-0' : 'left-0'}`}>
                <div className="menu-panel min-w-[240px]">
                  {g.items.map((it) =>
                    it.external ? (
                      <a key={it.href} href={it.href} className="menu-item text-ink-secondary">
                        {it.label}
                      </a>
                    ) : (
                      <Link
                        key={it.href}
                        href={it.href}
                        className={`menu-item ${activeHref === it.href ? 'bg-bg-secondary' : ''}`}
                      >
                        <div className={activeHref === it.href ? 'text-accent-light font-medium' : ''}>{it.label}</div>
                        {it.hint && <div className="text-[11px] text-ink-tertiary">{it.hint}</div>}
                      </Link>
                    ),
                  )}
                </div>
              </div>
            )}
          </div>
        )
      })}
    </nav>
  )
}

// Mobil: feste Tab-Leiste unten (daumenfreundlich). Bereiche mit mehreren
// Seiten öffnen ein Auswahl-Blatt.
export function MobileNav({ isAdmin = false, userName = null, hiddenHrefs = [] }: NavProps) {
  const pathname = usePathname() ?? '/'
  const [sheet, setSheet] = useState<string | null>(null)
  const GROUPS = useGroups(isAdmin, hiddenHrefs)

  useEffect(() => setSheet(null), [pathname])

  const current = GROUPS.find((g) => g.key === sheet)

  return (
    <>
      {current && (
        <div className="md:hidden fixed inset-0 z-50 bg-black/25" onClick={() => setSheet(null)}>
          <div
            className="sheet-in absolute bottom-0 inset-x-0 rounded-t-2xl border-t border-border-tertiary bg-bg-elevated p-2 pb-[calc(env(safe-area-inset-bottom)+5rem)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto h-1 w-10 rounded-full bg-border-strong mb-2" />
            <div className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-ink-tertiary">
              {current.key === 'admin' && userName ? `${current.label} · ${userName}` : current.label}
            </div>
            {current.items.map((it) => {
              const act = activeItemHref(pathname, current.items) === it.href
              return it.external ? (
                <a key={it.href} href={it.href} className="menu-item py-3 text-ink-secondary">{it.label}</a>
              ) : (
                <Link key={it.href} href={it.href} className={`menu-item py-3 ${act ? 'bg-bg-secondary' : ''}`}>
                  <div className={act ? 'text-accent-light font-medium' : ''}>{it.label}</div>
                  {it.hint && <div className="text-[11px] text-ink-tertiary">{it.hint}</div>}
                </Link>
              )
            })}
          </div>
        </div>
      )}

      <nav
        className="no-print md:hidden fixed bottom-0 inset-x-0 z-50 border-t border-border-tertiary bg-white/95 backdrop-blur-lg pb-[env(safe-area-inset-bottom)]"
        aria-label="Hauptnavigation"
      >
        <div className="grid" style={{ gridTemplateColumns: `repeat(${GROUPS.length}, minmax(0, 1fr))` }}>
          {GROUPS.map((g) => {
            const active = !!activeItemHref(pathname, g.items) || sheet === g.key
            const cls = `flex flex-col items-center justify-center gap-0.5 h-16 text-[10.5px] font-medium transition-colors ${
              active ? 'text-accent-light' : 'text-ink-tertiary hover:text-ink-secondary'
            }`
            const label = g.key === 'admin' ? 'Mehr' : g.label
            if (g.items.length === 1) {
              return (
                <Link key={g.key} href={g.items[0].href} className={cls} aria-current={active ? 'page' : undefined}>
                  <Icon>{g.icon}</Icon>
                  {label}
                </Link>
              )
            }
            return (
              <button key={g.key} type="button" className={cls} onClick={() => setSheet(sheet === g.key ? null : g.key)}>
                <Icon>{g.icon}</Icon>
                {label}
              </button>
            )
          })}
        </div>
      </nav>
    </>
  )
}
