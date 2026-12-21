'use client'

import { useState } from 'react'
import { ScoutingTargetForm, type ScoutingTeamOption } from '@/components/ScoutingTargetForm'

export function NewScoutingTargetForm({
  teams,
  defaultTeamId,
}: {
  teams: ScoutingTeamOption[]
  defaultTeamId?: string | null
}) {
  const [open, setOpen] = useState(false)

  if (!open) {
    return <button className="btn btn-primary" onClick={() => setOpen(true)}>+ Spielerin beobachten</button>
  }

  return (
    <div className="w-full mt-3">
      <ScoutingTargetForm teams={teams} defaultTeamId={defaultTeamId} onDone={() => setOpen(false)} />
    </div>
  )
}
