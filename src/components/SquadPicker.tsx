'use client'

import { useState } from 'react'
import { joinSquads, splitSquads } from '@/lib/labels'

// Mehrere Mannschaften ankreuzen, weitere als Text ergänzen.
// value/onChange: Kommaliste wie in ScoutingTarget.targetTeam
export function SquadPicker({ label, squads, value, onChange }: { label: string; squads: string[]; value: string; onChange: (v: string) => void }) {
  const chosen = splitSquads(value)
  const picked = chosen.filter((s) => squads.includes(s))
  const [other, setOther] = useState(chosen.filter((s) => !squads.includes(s)).join(', '))

  const update = (nextPicked: string[], nextOther: string) =>
    onChange(joinSquads([...squads.filter((s) => nextPicked.includes(s)), ...splitSquads(nextOther)]))

  return (
    <div role="group" aria-label={label}>
      <div className="label">{label} <span className="text-ink-tertiary">(mehrere möglich)</span></div>
      {squads.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-2">
          {squads.map((s) => (
            <label key={s} className="chip-toggle">
              <input
                type="checkbox"
                checked={picked.includes(s)}
                onChange={(e) => update(e.target.checked ? [...picked, s] : picked.filter((p) => p !== s), other)}
              />
              {s}
            </label>
          ))}
        </div>
      )}
      <input
        className="input"
        aria-label={`${label}: weitere Mannschaften`}
        placeholder="Weitere, mit Komma getrennt"
        value={other}
        onChange={(e) => {
          setOther(e.target.value)
          update(picked, e.target.value)
        }}
      />
    </div>
  )
}
