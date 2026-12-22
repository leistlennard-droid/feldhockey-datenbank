'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { teamLabel, POSITIONS, TRAINING_GROUPS } from '@/lib/labels'
import { isAdultCategory } from '@/lib/season'

export type PlayerInitial = {
  id: string
  firstName: string
  lastName: string
  birthDate: string // yyyy-mm-dd
  position: string
  altPosition: string | null
  jerseyNumber: number | null
  subTeam: string | null
  trainingGroup: string | null
  phone: string | null
  isCaptain: boolean
  teamId: string
  extraTeamIds: string[] // weitere Mannschaften, z.B. 2. Damen
}

type Team = { id: string; name: string; category: string; season: string | null; seasonType: string | null; archived?: boolean }

export function PlayerForm({
  teams,
  initial,
}: {
  teams: Team[]
  initial?: PlayerInitial
}) {
  const router = useRouter()
  const isEdit = !!initial
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [f, setF] = useState({
    firstName: initial?.firstName ?? '',
    lastName: initial?.lastName ?? '',
    birthDate: initial?.birthDate ?? '',
    position: initial?.position ?? 'MID',
    altPosition: initial?.altPosition ?? '',
    jerseyNumber: initial?.jerseyNumber != null ? String(initial.jerseyNumber) : '',
    subTeam: initial?.subTeam ?? '',
    trainingGroup: initial?.trainingGroup ?? '',
    phone: initial?.phone ?? '',
    isCaptain: initial?.isCaptain ?? false,
    teamId: initial?.teamId ?? teams[0]?.id ?? '',
    extraTeamIds: initial?.extraTeamIds ?? [],
  })
  const extraOptions = teams.filter(
    (t) => t.id !== f.teamId && isAdultCategory(t.category) && (!t.archived || f.extraTeamIds.includes(t.id)),
  )
  function set<K extends keyof typeof f>(k: K, v: (typeof f)[K]) {
    setF((p) => ({ ...p, [k]: v }))
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!f.teamId) {
      setError('Bitte zuerst ein Team auswählen bzw. unter „Teams“ anlegen.')
      return
    }
    setBusy(true)
    setError(null)
    const payload = {
      firstName: f.firstName,
      lastName: f.lastName,
      birthDate: f.birthDate,
      position: f.position,
      altPosition: f.altPosition || null,
      jerseyNumber: f.jerseyNumber ? parseInt(f.jerseyNumber, 10) : null,
      subTeam: f.subTeam || null,
      trainingGroup: f.trainingGroup || null,
      phone: f.phone || null,
      isCaptain: f.isCaptain,
      teamId: f.teamId,
      extraTeamIds: f.extraTeamIds.filter((id) => id !== f.teamId),
    }
    const res = await fetch(isEdit ? `/api/players/${initial!.id}` : '/api/players', {
      method: isEdit ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    setBusy(false)
    if (res.ok) {
      const saved = await res.json()
      router.push(`/players/${isEdit ? initial!.id : saved.id}`)
      router.refresh()
    } else {
      setError((await res.json()).error ?? 'Fehler beim Speichern')
    }
  }

  return (
    <form onSubmit={submit} className="card space-y-3 max-w-2xl">
      {error && <p className="text-sm text-danger-text">{error}</p>}

      {teams.length === 0 && (
        <p className="text-sm text-warn-text">
          Es gibt noch kein Team. Lege zuerst unter „Teams“ eine Mannschaft an.
        </p>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Vorname *</label>
          <input className="input" required value={f.firstName} onChange={(e) => set('firstName', e.target.value)} />
        </div>
        <div>
          <label className="label">Nachname *</label>
          <input className="input" required value={f.lastName} onChange={(e) => set('lastName', e.target.value)} />
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <div>
          <label className="label">Geburtsdatum *</label>
          <input type="date" className="input" required value={f.birthDate} onChange={(e) => set('birthDate', e.target.value)} />
        </div>
        <div>
          <label className="label">Hauptteam *</label>
          <select className="select" value={f.teamId} onChange={(e) => set('teamId', e.target.value)}>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {teamLabel(t)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Unterteam</label>
          <input className="input" placeholder="z.B. wU12.1" value={f.subTeam} onChange={(e) => set('subTeam', e.target.value)} />
        </div>
        <div>
          <label className="label">Trainingsgruppe</label>
          <input
            className="input"
            list="training-groups"
            placeholder="z.B. TG 1"
            value={f.trainingGroup}
            onChange={(e) => set('trainingGroup', e.target.value)}
          />
          <datalist id="training-groups">
            {TRAINING_GROUPS.map((g) => <option key={g} value={g} />)}
          </datalist>
        </div>
      </div>

      {extraOptions.length > 0 && (
        <div>
          <div className="label">Spielt zusätzlich in</div>
          <div className="flex flex-wrap gap-2">
            {extraOptions.map((t) => (
              <label key={t.id} className="chip-toggle">
                <input
                  type="checkbox"
                  checked={f.extraTeamIds.includes(t.id)}
                  onChange={(e) =>
                    set('extraTeamIds', e.target.checked ? [...f.extraTeamIds, t.id] : f.extraTeamIds.filter((id) => id !== t.id))
                  }
                />
                {teamLabel(t)}
              </label>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <div>
          <label className="label">Position *</label>
          <select className="select" value={f.position} onChange={(e) => set('position', e.target.value)}>
            {POSITIONS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Alternativposition</label>
          <select className="select" value={f.altPosition} onChange={(e) => set('altPosition', e.target.value)}>
            <option value="">— keine —</option>
            {POSITIONS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Rückennummer</label>
          <input type="number" className="input" value={f.jerseyNumber} onChange={(e) => set('jerseyNumber', e.target.value)} />
        </div>
        <div>
          <label className="label">Handynummer</label>
          <input type="tel" className="input" placeholder="+49 …" value={f.phone} onChange={(e) => set('phone', e.target.value)} />
        </div>
      </div>

      <p className="text-[11px] text-ink-tertiary">
        Verletzungen / Ausfälle &amp; Rückkehr werden über „+ Verletzung" (Kader oder
        Dashboard) gepflegt — nicht hier. Ecken-Jobs samt Rang pflegst du im Spielerprofil
        bzw. im Modul Wechselplan.
      </p>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={f.isCaptain} onChange={(e) => set('isCaptain', e.target.checked)} />
        Kapitänin
      </label>

      <div className="flex gap-2 justify-end pt-1">
        <button type="button" className="btn" onClick={() => router.back()}>Abbrechen</button>
        <button type="submit" className="btn btn-primary" disabled={busy || teams.length === 0}>
          {busy ? '…' : isEdit ? 'Änderungen speichern' : 'Spielerin anlegen'}
        </button>
      </div>
    </form>
  )
}
