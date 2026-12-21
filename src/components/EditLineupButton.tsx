'use client'

import { useState } from 'react'
import { LineupEditor, type LineupInitial } from '@/components/LineupEditor'
import type { SquadPlayer } from '@/lib/lineup'

export function EditLineupButton({
  lineupId,
  teamId,
  initial,
  squad,
  roster,
}: {
  lineupId: string
  teamId: string | null
  initial: LineupInitial
  squad: SquadPlayer[]
  roster: SquadPlayer[]
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className="btn" onClick={() => setOpen(true)}>
        Bearbeiten
      </button>
      {open && (
        <LineupEditor
          lineupId={lineupId}
          initial={initial}
          squad={squad}
          roster={roster}
          teamId={teamId}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  )
}
