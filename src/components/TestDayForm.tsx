'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ATHLETIC_TESTS } from '@/lib/labels'

type Team = { id: string; label: string }
type PlayerLite = { id: string; name: string; teamIds: string[] }

export function TestDayForm({
  teams,
  players,
  defaultTeamId,
}: {
  teams: Team[]
  players: PlayerLite[]
  defaultTeamId: string
}) {
  const router = useRouter()
  const [teamId, setTeamId] = useState(defaultTeamId || teams[0]?.id || '')
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [location, setLocation] = useState('')
  const [condition, setCondition] = useState('')
  // grid[playerId][testType] = { a: 'Versuch 1', b: 'Versuch 2' }
  const [grid, setGrid] = useState<
    Record<string, Record<string, { a: string; b: string }>>
  >({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const teamPlayers = useMemo(
    () => players.filter((p) => p.teamIds.includes(teamId)),
    [players, teamId],
  )

  function setCell(pid: string, type: string, attempt: 'a' | 'b', v: string) {
    setGrid((g) => {
      const cur = g[pid]?.[type] ?? { a: '', b: '' }
      return { ...g, [pid]: { ...(g[pid] ?? {}), [type]: { ...cur, [attempt]: v } } }
    })
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const entries = teamPlayers
      .map((p) => {
        const values: Record<string, number[]> = {}
        for (const t of ATHLETIC_TESTS) {
          const cell = grid[p.id]?.[t.type]
          if (!cell) continue
          const att = [cell.a, cell.b]
            .map((s) => parseFloat((s ?? '').trim().replace(',', '.')))
            .filter((n) => Number.isFinite(n))
          if (att.length > 0) values[t.type] = att
        }
        return { playerId: p.id, values }
      })
      .filter((e) => Object.keys(e.values).length > 0)

    if (entries.length === 0) {
      setError('Bitte mindestens einen Wert eingeben.')
      return
    }

    setBusy(true)
    const res = await fetch('/api/test-sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ teamId, date, location: location || null, condition: condition || null, entries }),
    })
    setBusy(false)
    if (res.ok) {
      router.push('/athletic')
      router.refresh()
    } else {
      setError((await res.json()).error ?? 'Fehler beim Speichern')
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <p className="text-sm text-danger-text">{error}</p>}

      <div className="card grid grid-cols-2 md:grid-cols-4 gap-3">
        <div>
          <label className="label">Team *</label>
          <select className="select" value={teamId} onChange={(e) => setTeamId(e.target.value)}>
            {teams.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Datum *</label>
          <input type="date" className="input" required value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label className="label">Ort</label>
          <input className="input" placeholder="Halle / Outdoor" value={location} onChange={(e) => setLocation(e.target.value)} />
        </div>
        <div>
          <label className="label">Bedingungen</label>
          <input className="input" placeholder="18°C, trocken" value={condition} onChange={(e) => setCondition(e.target.value)} />
        </div>
      </div>

      <div className="card overflow-x-auto">
        <h3 className="section-title">Werte erfassen ({teamPlayers.length} Spielerinnen)</h3>
        <table className="table-list min-w-[1100px]">
          <thead>
            <tr>
              <th>Spielerin</th>
              {ATHLETIC_TESTS.map((t) => (
                <th key={t.type} className="text-center">
                  {t.label}
                  <div className="font-normal text-ink-tertiary">
                    {t.unit} · 2 Versuche ({t.better === 'lower' ? 'kleiner' : 'größer'} zählt)
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {teamPlayers.map((p) => (
              <tr key={p.id}>
                <td className="font-medium whitespace-nowrap">{p.name}</td>
                {ATHLETIC_TESTS.map((t) => (
                  <td key={t.type}>
                    <div className="flex gap-1 justify-center">
                      <input
                        type="number"
                        step="0.01"
                        inputMode="decimal"
                        aria-label={`${p.name} ${t.label} Versuch 1`}
                        placeholder="V1"
                        className="input text-right py-1 w-20"
                        value={grid[p.id]?.[t.type]?.a ?? ''}
                        onChange={(e) => setCell(p.id, t.type, 'a', e.target.value)}
                      />
                      <input
                        type="number"
                        step="0.01"
                        inputMode="decimal"
                        aria-label={`${p.name} ${t.label} Versuch 2`}
                        placeholder="V2"
                        className="input text-right py-1 w-20"
                        value={grid[p.id]?.[t.type]?.b ?? ''}
                        onChange={(e) => setCell(p.id, t.type, 'b', e.target.value)}
                      />
                    </div>
                  </td>
                ))}
              </tr>
            ))}
            {teamPlayers.length === 0 && (
              <tr><td colSpan={ATHLETIC_TESTS.length + 1} className="text-center text-ink-secondary py-4">Keine Spielerinnen in diesem Team.</td></tr>
            )}
          </tbody>
        </table>
        <p className="text-[11px] text-ink-tertiary mt-2">
          Pro Test 2 Versuche (V1/V2) — gespeichert wird automatisch der bessere,
          beide Versuche stehen in den Notizen. Ein Versuch genügt; leere Felder
          werden ignoriert. Es wird ein „Testtag“ angelegt, alle Werte werden
          diesem Datum zugeordnet.
        </p>
      </div>

      <div className="flex gap-2 justify-end">
        <button type="button" className="btn" onClick={() => router.push('/athletic')}>Abbrechen</button>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? '…' : 'Testtag speichern'}</button>
      </div>
    </form>
  )
}
