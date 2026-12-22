'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

// Kandidat/in ins eigene Trainerteam übernehmen (oder zurück)
export function CoachTeamToggle({ id, inClub, primary }: { id: string; inClub: boolean; primary: boolean }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function toggle() {
    setBusy(true)
    setError(null)
    const res = await fetch(`/api/scouting/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(inClub ? { inClub: false } : { inClub: true, status: 'SIGNED' }),
    })
    setBusy(false)
    if (res.ok) router.refresh()
    else setError((await res.json().catch(() => ({}))).error ?? 'Das hat nicht geklappt.')
  }

  return (
    <div>
      <button type="button" className={`btn text-xs ${primary ? 'btn-primary' : ''}`} disabled={busy} onClick={toggle}>
        {inClub ? 'Zurück zu Kandidaten' : 'Ins Trainerteam übernehmen'}
      </button>
      {error && <p className="text-xs text-danger-text mt-1">{error}</p>}
    </div>
  )
}
