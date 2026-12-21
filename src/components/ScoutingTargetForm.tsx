'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { POSITIONS, SCOUTING_TIERS, SCOUTING_PRIORITIES } from '@/lib/labels'

const STATUS = [
  ['OBSERVING', 'Beobachten'],
  ['CONTACT', 'Kontakt'],
  ['TALKING', 'Gespräch'],
  ['OFFER_MADE', 'Angebot'],
  ['SIGNED', 'Verpflichtet'],
  ['REJECTED', 'Abgelehnt'],
  ['ARCHIVED', 'Archiviert'],
] as const

export type ScoutingTeamOption = { id: string; label: string }

export type ScoutingInitial = {
  id: string
  teamId: string // '' = noch keiner Mannschaft zugeordnet (Alt-Eintrag)
  firstName: string
  lastName: string
  birthDate: string // yyyy-mm-dd | ''
  position: string
  currentClub: string
  status: string
  fitScore: string
  tier: string
  priority: string
  strengths: string // Komma-getrennt
  weaknesses: string
  notes: string
}

export function ScoutingTargetForm({
  initial,
  onDone,
  teams,
  defaultTeamId,
}: {
  initial?: ScoutingInitial
  onDone?: () => void
  teams: ScoutingTeamOption[]
  defaultTeamId?: string | null
}) {
  const router = useRouter()
  const isEdit = !!initial
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fallbackTeam =
    defaultTeamId && teams.some((t) => t.id === defaultTeamId)
      ? defaultTeamId
      : teams.length === 1
        ? teams[0].id
        : ''
  const [f, setF] = useState({
    teamId: initial ? initial.teamId : fallbackTeam,
    firstName: initial?.firstName ?? '',
    lastName: initial?.lastName ?? '',
    birthDate: initial?.birthDate ?? '',
    position: initial?.position ?? 'MID',
    currentClub: initial?.currentClub ?? '',
    status: initial?.status ?? 'OBSERVING',
    fitScore: initial?.fitScore ?? '',
    tier: initial?.tier ?? '',
    priority: initial?.priority ?? '2',
    strengths: initial?.strengths ?? '',
    weaknesses: initial?.weaknesses ?? '',
    notes: initial?.notes ?? '',
  })

  function set(k: keyof typeof f, v: string) {
    setF((p) => ({ ...p, [k]: v }))
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!f.teamId) {
      setError('Bitte eine Mannschaft wählen.')
      return
    }
    setBusy(true)
    setError(null)
    const payload = {
      teamId: f.teamId,
      firstName: f.firstName,
      lastName: f.lastName,
      birthDate: f.birthDate || null,
      position: f.position,
      currentClub: f.currentClub,
      status: f.status,
      fitScore: f.fitScore ? parseInt(f.fitScore, 10) : null,
      tier: f.tier || null,
      priority: f.priority ? parseInt(f.priority, 10) : 2,
      strengths: f.strengths.split(',').map((s) => s.trim()).filter(Boolean),
      weaknesses: f.weaknesses.split(',').map((s) => s.trim()).filter(Boolean),
      notes: f.notes || null,
    }
    const res = await fetch(isEdit ? `/api/scouting/${initial!.id}` : '/api/scouting', {
      method: isEdit ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    setBusy(false)
    if (res.ok) {
      if (!isEdit) {
        setF({
          teamId: f.teamId,
          firstName: '', lastName: '', birthDate: '', position: 'MID', currentClub: '',
          status: 'OBSERVING', fitScore: '', tier: '', priority: '2',
          strengths: '', weaknesses: '', notes: '',
        })
      }
      router.refresh()
      onDone?.()
    } else {
      setError((await res.json()).error ?? 'Fehler beim Speichern')
    }
  }

  return (
    <form onSubmit={submit} className="space-y-2 border border-border-tertiary rounded-md p-3 bg-bg-secondary">
      {error && <p className="text-sm text-danger-text">{error}</p>}
      <div>
        <label className="label">Mannschaft *</label>
        <select
          className={`select ${!f.teamId ? 'border-warn' : ''}`}
          required
          value={f.teamId}
          onChange={(e) => set('teamId', e.target.value)}
        >
          <option value="" disabled>
            {teams.length === 0 ? '— erst eine Mannschaft anlegen —' : '— Mannschaft wählen —'}
          </option>
          {teams.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
        <p className="text-[11px] text-ink-tertiary mt-1">Für welche Mannschaft wird diese Spielerin gescoutet?</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
        <div>
          <label className="label">Vorname *</label>
          <input className="input" required value={f.firstName} onChange={(e) => set('firstName', e.target.value)} />
        </div>
        <div>
          <label className="label">Nachname *</label>
          <input className="input" required value={f.lastName} onChange={(e) => set('lastName', e.target.value)} />
        </div>
        <div>
          <label className="label">Geburtsdatum</label>
          <input type="date" className="input" value={f.birthDate} onChange={(e) => set('birthDate', e.target.value)} />
        </div>
        <div>
          <label className="label">Position *</label>
          <select className="select" value={f.position} onChange={(e) => set('position', e.target.value)}>
            {POSITIONS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Aktueller Verein *</label>
          <input className="input" required value={f.currentClub} onChange={(e) => set('currentClub', e.target.value)} />
        </div>
        <div>
          <label className="label">Status</label>
          <select className="select" value={f.status} onChange={(e) => set('status', e.target.value)}>
            {STATUS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Fit-Score (0–100)</label>
          <input type="number" min={0} max={100} className="input" value={f.fitScore} onChange={(e) => set('fitScore', e.target.value)} />
        </div>
        <div>
          <label className="label">Tier (Big Board)</label>
          <select className="select" value={f.tier} onChange={(e) => set('tier', e.target.value)}>
            <option value="">— kein Tier —</option>
            {SCOUTING_TIERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Priorität</label>
          <select className="select" value={f.priority} onChange={(e) => set('priority', e.target.value)}>
            {SCOUTING_PRIORITIES.map(([v, l]) => <option key={v} value={String(v)}>{l}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label className="label">Stärken (Komma-getrennt)</label>
        <input className="input" placeholder="Antritt, 1-gg-1, Pressing-Resistenz" value={f.strengths} onChange={(e) => set('strengths', e.target.value)} />
      </div>
      <div>
        <label className="label">Entwicklungsfelder (Komma-getrennt)</label>
        <input className="input" placeholder="Defensivverhalten" value={f.weaknesses} onChange={(e) => set('weaknesses', e.target.value)} />
      </div>
      <div>
        <label className="label">Notizen</label>
        <textarea className="textarea" rows={2} value={f.notes} onChange={(e) => set('notes', e.target.value)} />
      </div>
      <div className="flex gap-2 justify-end">
        {onDone && <button type="button" className="btn" onClick={onDone}>Abbrechen</button>}
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? '…' : isEdit ? 'Änderungen speichern' : 'Speichern'}
        </button>
      </div>
    </form>
  )
}
