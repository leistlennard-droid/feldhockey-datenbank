'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  ageClassFor,
  birthYearsFor,
  categoryFor,
  nextSeasonLabel,
  parseCategory,
  seasonStartYear,
  type Gender,
} from '@/lib/season'

export type WizardTeam = {
  id: string
  category: string
  name: string
  season: string | null
  seasonType: string | null
  color: string | null
  label: string
  players: { id: string; name: string; birthYear: number; jersey: number | null }[]
}

type Group = {
  key: string // z.B. „w|14“ oder „team|Damen 1“
  gender: Gender
  age: number | null // null = Erwachsenen-Mannschaft, wird übernommen
  category: string // Basis-Kategorie ohne .1/.2
  sourceTeamIds: string[]
}

type Player = WizardTeam['players'][number] & { fromTeamId: string; fromIndex: number | null; fromLabel: string; groupKey: string | null }

const KEEP = '' // Spielerin bleibt, wo sie ist

export function SeasonWizard({ teams }: { teams: WizardTeam[] }) {
  const seasons = useMemo(() => {
    const s = Array.from(new Set(teams.map((t) => t.season).filter((x): x is string => !!x)))
    return s.sort().reverse()
  }, [teams])

  const [source, setSource] = useState(seasons[0] ?? '')
  const [seasonType, setSeasonType] = useState<'FELD' | 'HALLE' | ''>(teams.some((t) => t.seasonType === 'FELD') ? 'FELD' : '')
  const [target, setTarget] = useState(nextSeasonLabel(seasons[0]))
  const [offset, setOffset] = useState(0)
  const [withAdults, setWithAdults] = useState(false)
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [assign, setAssign] = useState<Record<string, string>>({}) // playerId → Ziel (plan-Key oder team:<id>)
  const [archive, setArchive] = useState<Record<string, boolean>>({})
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [done, setDone] = useState<{ created: number; moved: number; archived: number } | null>(null)

  const startYear = seasonStartYear(target) ?? new Date().getFullYear()
  const sourceTeams = teams.filter(
    (t) => t.season === source && (t.seasonType ?? '') === seasonType && (withAdults || parseCategory(t.category).age != null),
  )


  const otherTeams = teams.filter((t) => !sourceTeams.includes(t) && t.season !== target)

  // Gruppen und Vorschlag je Spielerin
  const { groups, players } = useMemo(() => {
    const groups = new Map<string, Group>()
    const players: Player[] = []
    for (const t of sourceTeams) {
      const c = parseCategory(t.category)
      for (const p of t.players) {
        let key: string | null
        if (c.age != null) {
          const age = ageClassFor(p.birthYear, startYear, offset)
          if (age === 99) key = null
          else {
            key = `${c.gender}|${age}`
            if (!groups.has(key)) groups.set(key, { key, gender: c.gender, age, category: categoryFor(c.gender, age, null), sourceTeamIds: [] })
          }
        } else {
          key = `team|${t.category}`
          if (!groups.has(key)) groups.set(key, { key, gender: c.gender, age: null, category: t.category, sourceTeamIds: [] })
        }
        if (key) {
          const g = groups.get(key)!
          if (!g.sourceTeamIds.includes(t.id)) g.sourceTeamIds.push(t.id)
        }
        players.push({ ...p, fromTeamId: t.id, fromIndex: c.index, fromLabel: t.category, groupKey: key })
      }
    }
    const sorted = Array.from(groups.values()).sort((a, b) =>
      a.age == null ? 1 : b.age == null ? -1 : a.gender.localeCompare(b.gender) || a.age - b.age,
    )
    return { groups: sorted, players }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, seasonType, startYear, offset, teams, withAdults])

  const countOf = (g: Group) => counts[g.key] ?? 1
  const planKey = (g: Group, i: number) => `${g.key}#${i}`
  const clubName = sourceTeams[0]?.name ?? ''

  const plans = groups.flatMap((g) =>
    Array.from({ length: countOf(g) }, (_, i) => {
      const n = countOf(g)
      const category = g.age == null ? g.category : categoryFor(g.gender, g.age, n > 1 ? i + 1 : null)
      const years = g.age == null ? null : birthYearsFor(g.age, startYear, offset)
      return { key: planKey(g, i + 1), group: g, category, years }
    }),
  )

  function defaultTarget(p: Player): string {
    if (!p.groupKey) return KEEP
    const g = groups.find((x) => x.key === p.groupKey)!
    const i = p.fromIndex && p.fromIndex <= countOf(g) ? p.fromIndex : 1
    return planKey(g, i)
  }
  const targetOf = (p: Player) => {
    const a = assign[p.id]
    if (a === undefined) return defaultTarget(p)
    if (a === KEEP || a.startsWith('team:') || plans.some((pl) => pl.key === a)) return a
    return defaultTarget(p) // Plan gibt es nach Ändern der Anzahl nicht mehr
  }
  // Standard: archivieren, wenn niemand in der alten Mannschaft zurückbleibt
  const archiveOf = (id: string) =>
    id in archive ? archive[id] : players.filter((p) => p.fromTeamId === id).every((p) => targetOf(p) !== KEEP)

  function optionsFor() {
    return (
      <>
        <option value={KEEP}>bleibt in bisheriger Mannschaft</option>
        <optgroup label={`Neu ${target}`}>
          {plans.map((pl) => <option key={pl.key} value={pl.key}>{pl.category}</option>)}
        </optgroup>
        {otherTeams.length > 0 && (
          <optgroup label="Bestehende Mannschaft">
            {otherTeams.map((t) => <option key={t.id} value={`team:${t.id}`}>{t.label}</option>)}
          </optgroup>
        )}
      </>
    )
  }

  async function submit() {
    setBusy(true)
    setErr(null)
    const body = {
      targetSeason: target.trim(),
      seasonType: seasonType || null,
      archiveTeamIds: sourceTeams.filter((t) => archiveOf(t.id)).map((t) => t.id),
      teams: plans
        .map((pl) => {
          const ids = players.filter((p) => targetOf(p) === pl.key).map((p) => p.id)
          const fromTeams = Array.from(new Set(players.filter((p) => ids.includes(p.id)).map((p) => p.fromTeamId)))
          const firstSource = sourceTeams.find((t) => t.id === fromTeams[0])
          return {
            category: pl.category,
            name: clubName || pl.category,
            color: firstSource?.color ?? null,
            birthYearFrom: pl.years?.[0] ?? null,
            birthYearTo: pl.years?.[1] ?? null,
            accessFromTeamIds: fromTeams,
            playerIds: ids,
          }
        })
        .filter((t) => t.playerIds.length > 0),
      moves: players
        .filter((p) => targetOf(p).startsWith('team:'))
        .map((p) => ({ playerId: p.id, teamId: targetOf(p).slice(5) })),
    }
    if (body.teams.length === 0) {
      setBusy(false)
      setErr('Keine Spielerin einer neuen Mannschaft zugeordnet.')
      return
    }
    const res = await fetch('/api/seasons/rollover', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    setBusy(false)
    if (res.ok) setDone(await res.json())
    else setErr((await res.json()).error ?? 'Fehler beim Anlegen')
  }

  if (done) {
    return (
      <div className="card">
        <h2 className="section-title">Saison {target} angelegt</h2>
        <p className="text-sm text-ink-secondary mb-3">
          {done.created} neue Mannschaften, {done.moved} Spielerinnen verschoben, {done.archived} alte Mannschaften archiviert.
          Trainer mit eingeschränktem Zugriff sehen die neuen Mannschaften nach dem nächsten Anmelden.
        </p>
        <Link href="/teams" className="btn btn-primary">Zu den Mannschaften</Link>
      </div>
    )
  }

  if (seasons.length === 0) {
    return (
      <div className="card text-sm text-ink-secondary">
        Keine Mannschaft hat eine Saison eingetragen. Trage unter Mannschaften bei den Jugendteams die Saison ein (z. B. 2025/26), dann kann der Wechsel vorbereitet werden.
      </div>
    )
  }

  const unassigned = players.filter((p) => targetOf(p) === KEEP).length

  return (
    <div className="space-y-4">
      <div className="card grid grid-cols-2 md:grid-cols-4 gap-3">
        <div>
          <label className="label">Bisherige Saison</label>
          <select className="select" value={source} onChange={(e) => { setSource(e.target.value); setTarget(nextSeasonLabel(e.target.value)); setAssign({}); setCounts({}) }}>
            {seasons.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Feld / Halle</label>
          <select className="select" value={seasonType} onChange={(e) => { setSeasonType(e.target.value as 'FELD' | 'HALLE' | ''); setAssign({}); setCounts({}) }}>
            <option value="">ohne Angabe</option>
            <option value="FELD">Feld</option>
            <option value="HALLE">Halle</option>
          </select>
        </div>
        <div>
          <label className="label">Neue Saison</label>
          <input className="input" value={target} onChange={(e) => setTarget(e.target.value)} />
        </div>
        <div>
          <label className="label">Jahrgangsregel</label>
          <select className="select" value={offset} onChange={(e) => { setOffset(Number(e.target.value)); setAssign({}) }}>
            {[-1, 0, 1].map((o) => {
              const [a, b] = birthYearsFor(12, startYear, o)
              return <option key={o} value={o}>U12 = {a}/{b}</option>
            })}
          </select>
        </div>
      </div>

      <label className="text-sm inline-flex items-center gap-2 text-ink-secondary">
        <input type="checkbox" checked={withAdults} onChange={(e) => { setWithAdults(e.target.checked); setAssign({}) }} />
        Erwachsenen-Mannschaften (z. B. Damen 1) auch in die neue Saison übernehmen
      </label>

      {sourceTeams.length === 0 && (
        <div className="card text-sm text-ink-secondary">In dieser Saison gibt es keine Jugend-Mannschaften ({seasonType === 'FELD' ? 'Feld' : seasonType === 'HALLE' ? 'Halle' : 'ohne Feld/Halle'}). Jugend erkennt der Assistent an Kategorien wie „wU12“ oder „mU14.2“.</div>
      )}

      {groups.map((g) => {
        const n = countOf(g)
        const years = g.age == null ? null : birthYearsFor(g.age, startYear, offset)
        const groupPlans = plans.filter((pl) => pl.group.key === g.key)
        const members = players
          .filter((p) => groupPlans.some((pl) => pl.key === targetOf(p)))
          .sort((a, b) => targetOf(a).localeCompare(targetOf(b)) || a.name.localeCompare(b.name))
        return (
          <div key={g.key} className="card">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="section-title mb-0">{g.category}</h3>
                <div className="text-xs text-ink-secondary">
                  {years ? `Jahrgänge ${years[0]}/${years[1]} · ` : ''}{members.length} {members.length === 1 ? 'Spielerin' : 'Spielerinnen'}
                  {groupPlans.length > 1 && ' · ' + groupPlans.map((pl) => `${pl.category}: ${players.filter((p) => targetOf(p) === pl.key).length}`).join(' · ')}
                </div>
              </div>
              <div className="flex items-center gap-1 text-sm">
                <span className="text-ink-secondary mr-1">Mannschaften</span>
                {[1, 2, 3].map((k) => (
                  <button
                    key={k}
                    type="button"
                    className="chip-toggle"
                    aria-pressed={n === k}
                    onClick={() => setCounts((c) => ({ ...c, [g.key]: k }))}
                  >
                    {k}
                  </button>
                ))}
              </div>
            </div>
            <PlayerRows rows={members} targetOf={targetOf} setTarget={(id, v) => setAssign((a) => ({ ...a, [id]: v }))} options={optionsFor()} />
          </div>
        )
      })}

      {players.some((p) => !p.groupKey || targetOf(p) === KEEP || targetOf(p).startsWith('team:')) && (
        <div className="card">
          <h3 className="section-title mb-0">Nicht in einer neuen Mannschaft</h3>
          <p className="text-xs text-ink-secondary mb-3">Aus der Jugend herausgewachsen oder bewusst nicht verschoben. Hier z. B. in Damen 2 einteilen.</p>
          <PlayerRows
            rows={players.filter((p) => targetOf(p) === KEEP || targetOf(p).startsWith('team:'))}
            targetOf={targetOf}
            setTarget={(id, v) => setAssign((a) => ({ ...a, [id]: v }))}
            options={optionsFor()}
          />
        </div>
      )}

      {sourceTeams.length > 0 && (
        <div className="card">
          <h3 className="section-title">Abschluss</h3>
          <div className="text-sm mb-2">Diese Mannschaften der Saison {source} archivieren:</div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 mb-3">
            {sourceTeams.map((t) => (
              <label key={t.id} className="text-sm inline-flex items-center gap-1.5">
                <input type="checkbox" checked={archiveOf(t.id)} onChange={(e) => setArchive((a) => ({ ...a, [t.id]: e.target.checked }))} />
                {t.category}
              </label>
            ))}
          </div>
          <p className="text-xs text-ink-secondary mb-3">
            Archivierte Mannschaften verschwinden aus der Auswahl, Tests, Gespräche und Verletzungen bleiben bei den Spielerinnen. Trainer der alten Mannschaft bekommen Zugriff auf die neue.
            {unassigned > 0 && ` ${unassigned} ${unassigned === 1 ? 'Spielerin bleibt' : 'Spielerinnen bleiben'} in ihrer bisherigen Mannschaft.`}
          </p>
          {err && <p className="text-sm text-danger-text mb-2">{err}</p>}
          <button type="button" className="btn btn-primary" disabled={busy} onClick={submit}>
            {busy ? 'Wird angelegt …' : `Saison ${target} anlegen`}
          </button>
        </div>
      )}
    </div>
  )
}

function PlayerRows({
  rows, targetOf, setTarget, options,
}: {
  rows: Player[]
  targetOf: (p: Player) => string
  setTarget: (id: string, v: string) => void
  options: React.ReactNode
}) {
  if (rows.length === 0) return <p className="text-sm text-ink-tertiary">Niemand.</p>
  return (
    <div className="overflow-x-auto -mx-4 px-4">
      <table className="table-list table-compact">
        <thead>
          <tr><th>Spielerin</th><th>Jg.</th><th className="hidden sm:table-cell">Bisher</th><th>Neue Mannschaft</th></tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.id}>
              <td className="font-medium whitespace-nowrap">{p.name}</td>
              <td className="tabular-nums">{p.birthYear}</td>
              <td className="text-ink-secondary whitespace-nowrap hidden sm:table-cell">{p.fromLabel}</td>
              <td>
                <select className="select h-9 min-w-[9rem]" value={targetOf(p)} onChange={(e) => setTarget(p.id, e.target.value)}>
                  {options}
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
