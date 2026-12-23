'use client'

import { ThemeSwitch } from '@/components/ThemeSwitch'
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
  coach: (
    <>
      <circle cx="9" cy="14.5" r="5" />
      <path d="M9 9.5h11.5v3.5H14M9 9.5V6" />
    </>
  ),
  performance: (
    <>
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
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

export function Icon({ children }: { children: ReactNode }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  )
}

export function groups(isAdmin: boolean): Group[] {
  return [
    { key: 'heute', label: 'Heute', icon: I.home, items: [{ href: '/dashboard', label: 'Heute', hint: 'Dashboard' }] },
    {
      key: 'kader',
      label: 'Kader',
      icon: I.team,
      items: [
        { href: '/', label: 'Kader', hint: 'Alle Spielerinnen der Mannschaft' },
        { href: '/injuries', label: 'Verletzungen', hint: 'Ausfälle & Reha' },
        { href: '/availability', label: 'Abwesenheiten', hint: 'Urlaub, Arbeit, Schule' },
        { href: '/conversations', label: 'Gespräche', hint: 'Gesprächsprotokolle' },
      ],
    },
    {
      key: 'training',
      label: 'Training',
      icon: I.training,
      items: [
        { href: '/training', label: 'Saisonplanung', hint: 'Phasen, Termine, Einheiten' },
        { href: '/training/uebungen', label: 'Übungs-Bibliothek' },
      ],
    },
    { key: 'spieltag', label: 'Spieltag', icon: I.matchday, items: [{ href: '/lineups', label: 'Aufstellungen' }] },
    {
      key: 'leistung',
      label: 'Leistung',
      icon: I.performance,
      items: [
        { href: '/befinden', label: 'Befinden & Belastung', hint: 'Fragebögen der Spieler' },
        { href: '/athletic', label: 'Athletik', hint: 'Testbatterie & Ergebnisse' },
        { href: '/development', label: 'Entwicklung', hint: 'Verläufe & Fortschritt' },
        { href: '/compare', label: 'Vergleich', hint: 'Zwei Spielerinnen nebeneinander' },
      ],
    },
    { key: 'scouting', label: 'Scouting', icon: I.scouting, items: [{ href: '/scouting', label: 'Scouting · Big Board' }] },
    { key: 'trainer', label: 'Trainer', icon: I.coach, items: [{ href: '/trainer', label: 'Trainer', hint: 'Trainerteam, Kandidaten, Vereinbarungen' }] },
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

// Bereichsfarbe je Navigationsgruppe (nur Orientierung, nie Status)
export const AREA_DOT: Record<string, string> = {
  heute: 'bg-area-heute',
  kader: 'bg-area-kader',
  training: 'bg-area-training',
  spieltag: 'bg-area-spieltag',
  leistung: 'bg-area-leistung',
  scouting: 'bg-area-scouting',
  trainer: 'bg-area-trainer',
  admin: 'bg-area-verwaltung',
}
export const AREA_TEXT: Record<string, string> = {
  heute: 'text-area-heute',
  kader: 'text-area-kader',
  training: 'text-area-training',
  spieltag: 'text-area-spieltag',
  leistung: 'text-area-leistung',
  scouting: 'text-area-scouting',
  trainer: 'text-area-trainer',
  admin: 'text-area-verwaltung',
}

function isActiveHref(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/' || pathname.startsWith('/players')
  return pathname === href || pathname.startsWith(href + '/')
}

export function useGroups(isAdmin: boolean, hiddenHrefs: string[]) {
  const hide = new Set(hiddenHrefs)
  return groups(isAdmin)
    .map((g) => ({ ...g, items: g.items.filter((it) => !hide.has(it.href)) }))
    .filter((g) => g.items.length > 0)
}

export function activeItemHref(pathname: string, items: Item[]): string | null {
  // längster Treffer gewinnt (/training/uebungen vor /training)
  const hits = items.filter((it) => !it.external && isActiveHref(pathname, it.href))
  hits.sort((a, b) => b.href.length - a.href.length)
  return hits[0]?.href ?? null
}

export type NavProps = { isAdmin?: boolean; userName?: string | null; hiddenHrefs?: string[] }

// Mobil: feste Tab-Leiste unten (daumenfreundlich). Bereiche mit mehreren
// Seiten öffnen ein Auswahl-Blatt.
export function MobileNav({ isAdmin = false, userName = null, hiddenHrefs = [] }: NavProps) {
  const pathname = usePathname() ?? '/'
  const [sheet, setSheet] = useState<string | null>(null)
  // Handy: höchstens 6 Reiter → Scouting und Trainer wandern ins „Mehr“-Blatt
  const ALL = useGroups(isAdmin, hiddenHrefs)
  const extra = ALL.filter((g) => g.key === 'scouting' || g.key === 'trainer')
  const GROUPS = ALL.filter((g) => !extra.includes(g)).map((g) =>
    g.key === 'admin' ? { ...g, items: [...extra.flatMap((x) => x.items), ...g.items] } : g,
  )

  useEffect(() => setSheet(null), [pathname])

  const current = GROUPS.find((g) => g.key === sheet)

  return (
    <>
      {current && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/25" onClick={() => setSheet(null)}>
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
            {current.key === 'admin' && <ThemeSwitch className="border-t border-border-tertiary mt-1 pt-1" />}
          </div>
        </div>
      )}

      <nav
        className="no-print lg:hidden fixed bottom-0 inset-x-0 z-50 border-t border-border-tertiary bg-bg-primary/95 backdrop-blur-lg pb-[env(safe-area-inset-bottom)]"
        aria-label="Hauptnavigation"
      >
        <div className="grid" style={{ gridTemplateColumns: `repeat(${GROUPS.length}, minmax(0, 1fr))` }}>
          {GROUPS.map((g) => {
            const active = !!activeItemHref(pathname, g.items) || sheet === g.key
            const cls = `flex flex-col items-center justify-center gap-0.5 h-16 text-[10.5px] font-medium transition-colors ${
              active ? AREA_TEXT[g.key] : 'text-ink-tertiary hover:text-ink-secondary'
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

// Schmaler Farbstreifen unter dem Kopf: zeigt, in welchem Bereich man ist
export function AreaStripe({ isAdmin = false }: { isAdmin?: boolean }) {
  const pathname = usePathname() ?? '/'
  const g = groups(isAdmin).find((gr) => activeItemHref(pathname, gr.items))
  if (!g) return null
  return <div className={`absolute inset-x-0 -bottom-px h-0.5 ${AREA_DOT[g.key]} opacity-80`} aria-hidden="true" />
}
