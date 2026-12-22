'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { COACH_ROLES, POSITIONS, SCOUTING_TIERS, SCOUTING_PRIORITIES } from '@/lib/labels'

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
  // nur Trainer-Bereich
  coachRole?: string
  license?: string
  targetTeam?: string
  availableFrom?: string // yyyy-mm-dd | ''
  contact?: string
  experience?: string
  conditions?: string
}

const LICENSES = ['C-Lizenz', 'B-Lizenz', 'A-Lizenz', 'Diplom-Trainer/in']

export function ScoutingTargetForm({
  initial,
  onDone,
  teams,
  defaultTeamId,
  staff = false,
  squads = [],
  inClub = false,
  clubName = '',
}: {
  initial?: ScoutingInitial
  onDone?: () => void
  teams: ScoutingTeamOption[]
  defaultTeamId?: string | null
  staff?: boolean // Trainerkandidat statt Spielerin
  inClub?: boolean // gehört schon zum eigenen Trainerteam (ohne Pipeline-Felder)
  clubName?: string
  squads?: string[] // Vorschläge für „Vorgesehen für“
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
    currentClub: initial?.currentClub ?? (inClub ? clubName : ''),
    status: initial?.status ?? 'OBSERVING',
    fitScore: initial?.fitScore ?? '',
    tier: initial?.tier ?? '',
    priority: initial?.priority ?? '2',
    strengths: initial?.strengths ?? '',
    weaknesses: initial?.weaknesses ?? '',
    notes: initial?.notes ?? '',
    coachRole: initial?.coachRole ?? '',
    license: initial?.license ?? '',
    targetTeam: initial?.targetTeam ?? '',
    availableFrom: initial?.availableFrom ?? '',
    contact: initial?.contact ?? '',
    experience: initial?.experience ?? '',
    conditions: initial?.conditions ?? '',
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
      ...(staff
        ? {
            ...(isEdit ? {} : { inClub }),
            coachRole: f.coachRole || null,
            license: f.license || null,
            targetTeam: f.targetTeam || null,
            availableFrom: f.availableFrom || null,
            contact: f.contact || null,
            experience: f.experience || null,
            conditions: f.conditions || null,
          }
        : {}),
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
          coachRole: '', license: '', targetTeam: '', availableFrom: '',
          contact: '', experience: '', conditions: '',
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
      <div className={staff && teams.length === 1 && f.teamId ? 'hidden' : ''}>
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
        <p className="text-[11px] text-ink-tertiary mt-1">{staff ? 'In welcher Trainer-Liste steht dieser Eintrag?' : 'Für welche Mannschaft wird diese Spielerin gescoutet?'}</p>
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
        {staff ? (
          <div>
            <label className="label">Rolle *</label>
            <select className="select" required value={f.coachRole} onChange={(e) => set('coachRole', e.target.value)}>
              <option value="" disabled>— Rolle wählen —</option>
              {COACH_ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
        ) : (
          <div>
            <label className="label">Position *</label>
            <select className="select" value={f.position} onChange={(e) => set('position', e.target.value)}>
              {POSITIONS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
          </div>
        )}
        <div className={inClub ? 'hidden' : ''}>
          <label className="label">Aktueller Verein *</label>
          <input className="input" required placeholder={staff ? 'oder „ohne Verein“' : undefined} value={f.currentClub} onChange={(e) => set('currentClub', e.target.value)} />
        </div>
        {staff && (
          <>
            <div>
              <label className="label">Lizenz</label>
              <input className="input" list="coach-licenses" value={f.license} onChange={(e) => set('license', e.target.value)} />
              <datalist id="coach-licenses">{LICENSES.map((l) => <option key={l} value={l} />)}</datalist>
            </div>
            <div>
              <label className="label">{inClub ? 'Trainiert' : 'Vorgesehen für'}</label>
              <input className="input" list="coach-squads" placeholder="z.B. Damen 1" value={f.targetTeam} onChange={(e) => set('targetTeam', e.target.value)} />
              <datalist id="coach-squads">{squads.map((l) => <option key={l} value={l} />)}</datalist>
            </div>
            <div className={inClub ? 'hidden' : ''}>
              <label className="label">Verfügbar ab</label>
              <input type="date" className="input" value={f.availableFrom} onChange={(e) => set('availableFrom', e.target.value)} />
            </div>
            <div>
              <label className="label">Kontakt</label>
              <input className="input" placeholder="Telefon oder E-Mail" value={f.contact} onChange={(e) => set('contact', e.target.value)} />
            </div>
          </>
        )}
        {!inClub && (
          <>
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
          </>
        )}
      </div>
      {staff && (
        <>
          <div>
            <label className="label">Bisherige Stationen</label>
            <textarea className="textarea" rows={2} placeholder="Verein, Mannschaft, Zeitraum, Erfolge" value={f.experience} onChange={(e) => set('experience', e.target.value)} />
          </div>
          <div>
            <label className="label">Rahmenbedingungen</label>
            <textarea className="textarea" rows={2} placeholder="Umfang, Gehaltsvorstellung, Vertragslage" value={f.conditions} onChange={(e) => set('conditions', e.target.value)} />
          </div>
        </>
      )}
      <div>
        <label className="label">Stärken (Komma-getrennt)</label>
        <input className="input" placeholder={staff ? 'Trainingsplanung, Umgang mit jungen Spielerinnen' : 'Antritt, 1-gg-1, Pressing-Resistenz'} value={f.strengths} onChange={(e) => set('strengths', e.target.value)} />
      </div>
      <div>
        <label className="label">Entwicklungsfelder (Komma-getrennt)</label>
        <input className="input" placeholder={staff ? 'Erfahrung im Leistungsbereich' : 'Defensivverhalten'} value={f.weaknesses} onChange={(e) => set('weaknesses', e.target.value)} />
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
