'use client'

import { useEffect, useState } from 'react'
import { THEME_COOKIE, type Theme } from '@/lib/theme'


const OPTIONS: [Theme, string][] = [
  ['light', 'Hell'],
  ['dark', 'Dunkel'],
  ['system', 'Auto'],
]

// Erscheinungsbild je Gerät: gespeichert im Cookie, damit der Server die Seite
// gleich im richtigen Design ausliefert (kein Aufblitzen).
export function ThemeSwitch({ className = '' }: { className?: string }) {
  const [theme, setTheme] = useState<Theme>('light')
  useEffect(() => {
    const t = document.documentElement.dataset.theme
    if (t === 'dark' || t === 'system' || t === 'light') setTheme(t)
  }, [])

  function choose(t: Theme) {
    setTheme(t)
    document.documentElement.dataset.theme = t
    document.cookie = `${THEME_COOKIE}=${t}; path=/; max-age=31536000; samesite=lax`
  }

  return (
    <div className={className}>
      <div className="px-3 pt-2 pb-1 text-[11px] font-medium text-ink-tertiary">Erscheinungsbild</div>
      <div className="mx-2 mb-1 grid grid-cols-3 gap-1 rounded-lg bg-bg-secondary p-0.5" role="radiogroup" aria-label="Erscheinungsbild" title="Auto = wie am Gerät eingestellt">
        {OPTIONS.map(([v, label]) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={theme === v}
            onClick={() => choose(v)}
            className={`rounded-md px-2 py-1.5 text-xs transition ${
              theme === v ? 'bg-bg-primary text-ink-primary font-medium shadow-card' : 'text-ink-secondary hover:text-ink-primary'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}
