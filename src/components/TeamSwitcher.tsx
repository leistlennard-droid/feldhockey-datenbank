'use client'

import { useRouter } from 'next/navigation'
import { teamLabel } from '@/lib/labels'

type Team = { id: string; name: string; category: string; season: string | null; seasonType: string | null; color?: string | null; kind: string }

export function TeamSwitcher({ teams, current }: { teams: Team[]; current: string }) {
  const router = useRouter()

  function onChange(v: string) {
    document.cookie = `selectedTeamId=${v}; path=/; max-age=31536000; samesite=lax`
    // Trainer-Mannschaften haben nur den Trainer-Bereich
    if (teams.find((t) => t.id === v)?.kind === 'STAFF') router.push('/trainer')
    router.refresh()
  }

  const players = teams.filter((t) => t.kind !== 'STAFF')
  const staff = teams.filter((t) => t.kind === 'STAFF')
  const option = (t: Team) => (
    <option key={t.id} value={t.id}>
      {teamLabel(t)}
    </option>
  )
  const color = teams.find((t) => t.id === current)?.color
  return (
    <label className="relative block">
      {color && (
        <span
          className="pointer-events-none absolute right-8 top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full"
          style={{ backgroundColor: color }}
          aria-hidden="true"
        />
      )}
      <span className="sr-only">Mannschaft auswählen</span>
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-semibold uppercase tracking-wider text-ink-tertiary">
        Team
      </span>
      <select
        className={`select h-9 pl-14 ${color ? "pr-14" : ""} text-[13px] font-medium bg-bg-secondary/60 truncate`}
        value={current}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="ALL">Alle Mannschaften</option>
        {players.map(option)}
        {staff.length > 0 && <optgroup label="Trainer-Bereich">{staff.map(option)}</optgroup>}
      </select>
    </label>
  )
}
