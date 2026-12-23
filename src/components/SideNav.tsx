'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ThemeSwitch } from '@/components/ThemeSwitch'
import { activeItemHref, AREA_DOT, AREA_TEXT, Icon, useGroups, type NavProps } from '@/components/MainNav'
import { SIDEBAR_COOKIE } from '@/lib/theme'

// Desktop (ab lg): schmale Symbolleiste links. Klappt beim Drüberfahren über den
// Inhalt auf; mit der Stecknadel bleibt sie offen und der Inhalt rückt zur Seite.
// Unterpunkte sind eingeklappt als Punkte in gleicher Zeilenhöhe sichtbar, damit
// beim Aufklappen kein Symbol unter der Maus wegrutscht.
export function SideNav({
  isAdmin = false,
  userName = null,
  hiddenHrefs = [],
  initialPinned = false,
}: NavProps & { initialPinned?: boolean }) {
  const pathname = usePathname() ?? '/'
  const GROUPS = useGroups(isAdmin, hiddenHrefs)
  const activeKey = GROUPS.find((g) => activeItemHref(pathname, g.items))?.key ?? null
  const [pinned, setPinned] = useState(initialPinned)
  const [hover, setHover] = useState(false)
  const [openGroup, setOpenGroup] = useState<string | null>(activeKey)
  const timer = useRef<ReturnType<typeof setTimeout>>()
  const ref = useRef<HTMLElement>(null)
  const open = pinned || hover

  useEffect(() => setOpenGroup(activeKey), [activeKey, pathname])
  useEffect(() => () => clearTimeout(timer.current), [])

  // Touch-Geräte haben kein „Maus verlässt“: Tippen daneben klappt ein
  useEffect(() => {
    if (!hover) return
    const away = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) close(0)
    }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [hover])

  function later(fn: () => void, ms: number) {
    clearTimeout(timer.current)
    timer.current = setTimeout(fn, ms)
  }
  function close(ms: number) {
    later(() => {
      setHover(false)
      setOpenGroup(activeKey)
    }, ms)
  }

  function togglePin() {
    const next = !pinned
    setPinned(next)
    if (next) document.documentElement.dataset.sidebar = 'pinned'
    else delete document.documentElement.dataset.sidebar
    document.cookie = `${SIDEBAR_COOKIE}=${next ? 'pinned' : 'auto'}; path=/; max-age=31536000; samesite=lax`
  }

  const labelCls = `truncate transition-opacity duration-150 ${open ? 'opacity-100' : 'opacity-0'}`

  function renderGroup(g: (typeof GROUPS)[number]) {
    const activeHref = activeItemHref(pathname, g.items)
    const active = !!activeHref
    const single = g.items.length === 1
    const expanded = !single && openGroup === g.key
    const label = g.key === 'admin' && userName ? userName : g.label
    const row = `relative flex w-full items-center gap-3 h-10 rounded-lg pl-[9px] pr-2 text-sm transition-colors ${
      active ? 'bg-bg-secondary text-ink-primary font-medium' : 'text-ink-secondary hover:text-ink-primary hover:bg-bg-secondary/60'
    }`
    const inner = (
      <>
        <span className={`shrink-0 ${active ? AREA_TEXT[g.key] : ''}`}><Icon>{g.icon}</Icon></span>
        <span className={labelCls}>{label}</span>
      </>
    )
    return (
      <div key={g.key}>
        {single ? (
          <Link href={g.items[0].href} className={row} aria-label={label} aria-current={active ? 'page' : undefined}>
            {inner}
          </Link>
        ) : (
          <button
            type="button"
            className={row}
            aria-label={label}
            aria-expanded={expanded}
            onClick={() => {
              if (!open) setHover(true)
              setOpenGroup(expanded && open ? null : g.key)
            }}
          >
            {inner}
            <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6"
              className={`ml-auto shrink-0 transition ${open ? 'opacity-60' : 'opacity-0'} ${expanded ? 'rotate-180' : ''}`} aria-hidden="true">
              <path d="M3 4.5l3 3 3-3" />
            </svg>
          </button>
        )}
        {expanded && (
          <div className="py-0.5">
            {g.items.map((it) => {
              const here = activeHref === it.href
              const cls = `flex items-center gap-3 h-8 rounded-lg pl-[17px] pr-2 text-[13px] transition-colors ${
                here ? 'text-ink-primary font-medium' : 'text-ink-secondary hover:text-ink-primary hover:bg-bg-secondary/60'
              }`
              const body = (
                <>
                  <span className={`shrink-0 mr-2 w-1.5 h-1.5 rounded-full ${here ? AREA_DOT[g.key] : 'bg-border-strong'}`} aria-hidden="true" />
                  <span className={labelCls}>{it.label}</span>
                </>
              )
              return it.external ? (
                <a key={it.href} href={it.href} className={cls} aria-label={it.label}>{body}</a>
              ) : (
                <Link key={it.href} href={it.href} className={cls} title={open ? it.hint : undefined} aria-label={it.label} aria-current={here ? 'page' : undefined}>
                  {body}
                </Link>
              )
            })}
            {g.key === 'admin' && open && <ThemeSwitch />}
          </div>
        )}
      </div>
    )
  }

  return (
    <aside
      ref={ref}
      className={`no-print hidden lg:flex flex-col fixed inset-y-0 left-0 z-50 border-r border-border-tertiary bg-bg-primary overflow-hidden transition-[width,box-shadow] duration-200 ease-out ${
        open ? 'w-60' : 'w-16'
      } ${hover && !pinned ? 'shadow-pop' : ''}`}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') later(() => setHover(true), 80) }}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') close(200) }}
      onFocus={(e) => { if (e.target.matches(':focus-visible')) later(() => setHover(true), 0) }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) close(0) }}
      onKeyDown={(e) => { if (e.key === 'Escape') close(0) }}
    >
      <div className="flex items-center h-16 shrink-0 px-3 gap-2.5">
        <Link href="/dashboard" className="flex items-center gap-2.5 min-w-0" aria-label="Hockey Hub, zur Startseite">
          <span className="w-9 h-9 ml-px shrink-0 rounded-xl bg-gradient-to-br from-accent to-[#9C4A31] text-white flex items-center justify-center font-semibold shadow-sm">H</span>
          <span className={`text-sm font-semibold ${labelCls}`}>Hockey Hub</span>
        </Link>
        {open && (
          <button
            type="button"
            className={`icon-btn ml-auto shrink-0 ${pinned ? 'text-accent-light bg-accent-bg' : ''}`}
            onClick={togglePin}
            aria-pressed={pinned}
            aria-label="Menü offen halten"
            title={pinned ? 'Menü wieder automatisch einklappen' : 'Menü offen halten'}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill={pinned ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 3.5h6l-1 6 3.5 3.5v1.5h-11V13L10 9.5zM12 14.5V21" />
            </svg>
          </button>
        )}
      </div>
      <nav className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden no-scrollbar flex flex-col px-3 pb-3" aria-label="Hauptnavigation">
        <div className="space-y-0.5">{GROUPS.filter((g) => g.key !== 'admin').map(renderGroup)}</div>
        <div className="mt-auto pt-3">
          <div className="border-t border-border-tertiary pt-2">{GROUPS.filter((g) => g.key === 'admin').map(renderGroup)}</div>
        </div>
      </nav>
    </aside>
  )
}
