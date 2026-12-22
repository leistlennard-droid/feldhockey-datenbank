'use client'

import { useState } from 'react'
import { ScoutingTargetForm, type ScoutingTeamOption } from '@/components/ScoutingTargetForm'

export function NewScoutingTargetForm({
  teams,
  defaultTeamId,
  staff = false,
  squads,
  inClub = false,
  clubName,
}: {
  teams: ScoutingTeamOption[]
  defaultTeamId?: string | null
  staff?: boolean
  squads?: string[]
  inClub?: boolean
  clubName?: string
}) {
  const [open, setOpen] = useState(false)

  if (!open) {
    return <button className="btn btn-primary" onClick={() => setOpen(true)}>{inClub ? '+ Trainer/in' : staff ? '+ Trainerkandidat/in' : '+ Spielerin beobachten'}</button>
  }

  return (
    <div className="w-full mt-3">
      <ScoutingTargetForm teams={teams} defaultTeamId={defaultTeamId} staff={staff} squads={squads} inClub={inClub} clubName={clubName} onDone={() => setOpen(false)} />
    </div>
  )
}
