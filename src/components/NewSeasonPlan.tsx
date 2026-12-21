'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export function NewSeasonPlan({
  teamId,
  defaultSeason,
}: {
  teamId: string | null
  defaultSeason: string
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [season, setSeason] = useState(defaultSeason)
  const [subTeam, setSubTeam] = useState('')
  const [trainingGroup, setTrainingGroup] = useState('')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const res = await fetch('/api/season-plans', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        teamId,
        season,
        name,
        subTeam: subTeam || null,
        trainingGroup: trainingGroup || null,
      }),
    })
    setBusy(false)
    if (res.ok) {
      const j = await res.json()
      router.push(`/training/${j.id}`)
      router.refresh()
    } else {
      setError((await res.json()).error ?? 'Fehler beim Speichern')
    }
  }

  if (!open) {
    return <button className="btn btn-primary" onClick={() => setOpen(true)}>+ Neuer Saisonplan</button>
  }

  return (
    <form onSubmit={submit} className="space-y-2 border border-border-tertiary rounded-md p-3 bg-bg-secondary">
      {error && <p className="text-sm text-danger-text">{error}</p>}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        <div>
          <label className="label">Name *</label>
          <input className="input" required placeholder="Feldsaison 2026" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label className="label">Saison *</label>
          <input className="input" required value={season} onChange={(e) => setSeason(e.target.value)} />
        </div>
        <div>
          <label className="label">Unterteam</label>
          <input className="input" placeholder="z.B. wU12.1" value={subTeam} onChange={(e) => setSubTeam(e.target.value)} />
        </div>
        <div>
          <label className="label">Trainingsgruppe</label>
          <input className="input" placeholder="z.B. TG 1" value={trainingGroup} onChange={(e) => setTrainingGroup(e.target.value)} />
        </div>
      </div>
      <div className="flex gap-2 justify-end">
        <button type="button" className="btn" onClick={() => setOpen(false)}>Abbrechen</button>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? '…' : 'Anlegen'}</button>
      </div>
    </form>
  )
}
