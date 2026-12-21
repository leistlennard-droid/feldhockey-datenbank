'use client'

import { useRouter } from 'next/navigation'
import { teamLabel } from '@/lib/labels'

type Team = { id: string; name: string; category: string; season: string | null; seasonType: string | null }

export function TeamSwitcher({ teams, current }: { teams: Team[]; current: string }) {
  const router = useRouter()

  function onChange(v: string) {
    document.cookie = `selectedTeamId=${v}; path=/; max-age=31536000; samesite=lax`
    router.refresh()
  }

  return (
    <label className="relative block">
      <span className="sr-only">Mannschaft auswählen</span>
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-semibold uppercase tracking-wider text-ink-tertiary">
        Team
      </span>
      <select
        className="select h-9 pl-14 text-[13px] font-medium bg-bg-secondary/60"
        value={current}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="ALL">Alle Mannschaften</option>
        {teams.map((t) => (
          <option key={t.id} value={t.id}>
            {teamLabel(t)}
          </option>
        ))}
      </select>
    </label>
  )
}
