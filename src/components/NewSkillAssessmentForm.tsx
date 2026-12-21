'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { SKILL_FIELDS } from '@/lib/labels'

const OCCASIONS = [
  ['TESTSPIEL', 'Testspiel'],
  ['LIGASPIEL', 'Ligaspiel'],
  ['ALLGEMEIN', 'allgemeiner Eindruck'],
] as const

type SkillState = { value: number; na: boolean }

export function NewSkillAssessmentForm({ playerId }: { playerId: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [occasion, setOccasion] = useState('ALLGEMEIN')
  const [strengths, setStrengths] = useState('')
  const [developmentAreas, setDevelopmentAreas] = useState('')
  const [skills, setSkills] = useState<Record<string, SkillState>>(
    Object.fromEntries(SKILL_FIELDS.map(([k]) => [k, { value: 5, na: false }])),
  )
  const [overall, setOverall] = useState<SkillState>({ value: 50, na: false })

  function setSkill(k: string, patch: Partial<SkillState>) {
    setSkills((s) => ({ ...s, [k]: { ...s[k], ...patch } }))
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const payload: Record<string, unknown> = {
      playerId,
      date,
      occasion,
      strengths: strengths || null,
      developmentAreas: developmentAreas || null,
    }
    for (const [k] of SKILL_FIELDS) {
      payload[k] = skills[k].na ? null : skills[k].value
    }
    payload.overall = overall.na ? null : Math.round(overall.value)
    const res = await fetch('/api/skill-assessments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    setBusy(false)
    if (res.ok) {
      setStrengths('')
      setDevelopmentAreas('')
      setSkills(Object.fromEntries(SKILL_FIELDS.map(([k]) => [k, { value: 5, na: false }])))
      setOverall({ value: 50, na: false })
      setOpen(false)
      router.refresh()
    } else {
      setError((await res.json()).error ?? 'Fehler beim Speichern')
    }
  }

  if (!open) {
    return <button className="btn" onClick={() => setOpen(true)}>+ Skill-Bewertung</button>
  }

  return (
    <form onSubmit={submit} className="space-y-3 border border-border-tertiary rounded-md p-3 bg-bg-secondary">
      {error && <p className="text-sm text-danger-text">{error}</p>}

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Datum</label>
          <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label className="label">Art</label>
          <select className="select" value={occasion} onChange={(e) => setOccasion(e.target.value)}>
            {OCCASIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="text-xs text-ink-secondary">Skills (0–10) — Regler ziehen oder „nicht bewertet"</div>
        {SKILL_FIELDS.map(([k, label]) => {
          const s = skills[k]
          return (
            <div key={k} className="grid grid-cols-[8.5rem_1fr_2.5rem_7rem] items-center gap-3">
              <span className="text-sm">{label}</span>
              <input
                type="range"
                min={0}
                max={10}
                step={0.5}
                value={s.value}
                disabled={s.na}
                onChange={(e) => setSkill(k, { value: parseFloat(e.target.value) })}
                className={`w-full accent-accent ${s.na ? 'opacity-40' : ''}`}
              />
              <span className={`text-sm text-right tabular-nums ${s.na ? 'text-ink-tertiary' : 'font-medium'}`}>
                {s.na ? '—' : s.value.toFixed(1)}
              </span>
              <label className="flex items-center gap-1.5 text-xs text-ink-secondary">
                <input
                  type="checkbox"
                  checked={s.na}
                  onChange={(e) => setSkill(k, { na: e.target.checked })}
                />
                nicht bewertet
              </label>
            </div>
          )
        })}
      </div>

      <div className="grid grid-cols-[8.5rem_1fr_2.5rem_7rem] items-center gap-3 pt-1 border-t border-border-tertiary">
        <span className="text-sm font-medium">Gesamteindruck</span>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={overall.value}
          disabled={overall.na}
          onChange={(e) => setOverall({ ...overall, value: parseFloat(e.target.value) })}
          className={`w-full accent-accent ${overall.na ? 'opacity-40' : ''}`}
        />
        <span className={`text-sm text-right tabular-nums ${overall.na ? 'text-ink-tertiary' : 'font-medium'}`}>
          {overall.na ? '—' : overall.value}
        </span>
        <label className="flex items-center gap-1.5 text-xs text-ink-secondary">
          <input
            type="checkbox"
            checked={overall.na}
            onChange={(e) => setOverall({ ...overall, na: e.target.checked })}
          />
          nicht bewertet
        </label>
      </div>
      <div className="text-[11px] text-ink-tertiary -mt-1">Gesamteindruck-Skala 0–100</div>

      <div>
        <label className="label">Außergewöhnliche Stärken</label>
        <textarea className="textarea" rows={3} value={strengths} onChange={(e) => setStrengths(e.target.value)} />
      </div>
      <div>
        <label className="label">Entwicklungsfelder</label>
        <textarea className="textarea" rows={3} value={developmentAreas} onChange={(e) => setDevelopmentAreas(e.target.value)} />
      </div>

      <div className="flex gap-2 justify-end">
        <button type="button" className="btn" onClick={() => setOpen(false)}>Abbrechen</button>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? '…' : 'Speichern'}</button>
      </div>
    </form>
  )
}
