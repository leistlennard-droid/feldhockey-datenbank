'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  AGE_CLASSES,
  ageClassFor,
  birthYearsFor,
  categoryFor,
  isAdultCategory,
  nextSeasonLabel,
  parseCategory,
  seasonStartYear,
  type Gender,
} from '@/lib/season'

export type WizardTeam = {
  id: string
  archived: boolean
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
  sourceTeamIds: string[] // woher die Spielerinnen kommen
  sameAgeTeamIds: string[] // bisherige Mannschaften derselben Altersklasse
  defaultCount: number // wie viele Mannschaften es bisher gab (.1/.2/.3)
}

type Player = WizardTeam['players'][number] & { fromTeamId: string; fromIndex: number | null; fromLabel: string; groupKey: string | null }

const KEEP = '' // Spielerin bleibt, wo sie ist

export function SeasonWizard({ teams }: { teams: WizardTeam[] }) {
  const active = useMemo(() => teams.filter((t) => !t.archived), [teams])
  const youth = useMemo(() => active.filter((t) => parseCategory(t.category).age != null), [active])
  // Vorgaben: Folgesaison der jüngsten Saison, Feld/Halle wie die meisten Jugendmannschaften
  const [target, setTarget] = useState(() =>
    nextSeasonLabel((youth.length ? youth : active).map((t) => t.season).filter((x): x is string => !!x).sort().pop()),
  )
  const [seasonType, setSeasonType] = useState<'FELD' | 'HALLE' | ''>(() => {
    const n = (v: string) => youth.filter((t) => t.seasonType === v).length
    return n('FELD') + n('HALLE') === 0 ? '' : n('HALLE') > n('FELD') ? 'HALLE' : 'FELD'
  })
  const [skipped, setSkipped] = useState<Record<string, boolean>>({}) // teamId → bewusst nicht dabei
  const [offset, setOffset] = useState(0)
  const [withAdults, setWithAdults] = useState(false)
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [assign, setAssign] = useState<Record<string, string>>({}) // playerId → Ziel (plan-Key oder team:<id>)
  const [archive, setArchive] = useState<Record<string, boolean>>({})
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [done, setDone] = useState<{ created: number; moved: number; archived: number } | null>(null)

  const startYear = seasonStartYear(target) ?? new Date().getFullYear()

  // Warum eine Mannschaft nicht in die neue Saison wechseln kann (null = kann)
  function blockedReason(t: WizardTeam): string | null {
    if (t.season === target.trim() && (t.seasonType ?? '') === seasonType) return `gibt es für ${target} schon`
    const start = seasonStartYear(t.season)
    if (start != null && start > startYear) return `gehört zur späteren Saison ${t.season}`
    return null
  }
  const available = youth.filter((t) => !blockedReason(t))
  const sourceTeams = active.filter(
    (t) => !blockedReason(t) && !skipped[t.id] && (parseCategory(t.category).age != null || (withAdults && isAdultCategory(t.category))),
  )
  const sourceKey = sourceTeams.map((t) => t.id).join()

  // Fehlende Jugendmannschaften mit Grund
  const missing: { label: string; reason: string }[] = [
    ...youth.flatMap((t) => {
      const reason = blockedReason(t)
      return reason ? [{ label: t.label, reason }] : []
    }),
    ...active
      .filter((t) => parseCategory(t.category).age == null && !isAdultCategory(t.category))
      .map((t) => ({ label: t.label, reason: 'Altersklasse nicht erkannt, Kategorie bitte z. B. „wU12“ nennen' })),
    ...(['w', 'm'] as const).flatMap((g) =>
      AGE_CLASSES.filter((a) => !youth.some((t) => { const c = parseCategory(t.category); return c.gender === g && c.age === a })).map((a) => ({
        label: categoryFor(g, a, null),
        reason: teams.some((t) => { const c = parseCategory(t.category); return t.archived && c.gender === g && c.age === a })
          ? 'nur im Archiv, unter Mannschaften reaktivieren'
          : 'noch nicht angelegt',
      })),
    ),
  ]

  const otherTeams = active.filter((t) => !sourceTeams.includes(t) && t.season !== target)

  // Gruppen und Vorschlag je Spielerin
  const { groups, players } = useMemo(() => {
    const groups = new Map<string, Group>()
    const players: Player[] = []
    for (const t of sourceTeams) {
      const c = parseCategory(t.category)
      // Jede Mannschaft gibt es auch in der neuen Saison, selbst wenn noch niemand drinsteht
      if (c.age != null) {
        const key = `${c.gender}|${c.age}`
        const g = groups.get(key) ?? { key, gender: c.gender, age: c.age, category: categoryFor(c.gender, c.age, null), sourceTeamIds: [], sameAgeTeamIds: [], defaultCount: 1 }
        g.sameAgeTeamIds.push(t.id)
        g.defaultCount = Math.min(3, Math.max(g.defaultCount, c.index ?? 1))
        groups.set(key, g)
      } else {
        const key = `team|${t.category}`
        const g = groups.get(key) ?? { key, gender: c.gender, age: null, category: t.category, sourceTeamIds: [], sameAgeTeamIds: [], defaultCount: 1 }
        g.sameAgeTeamIds.push(t.id)
        groups.set(key, g)
      }
      for (const p of t.players) {
        let key: string | null
        if (c.age != null) {
          const age = ageClassFor(p.birthYear, startYear, offset)
          if (age === 99) key = null
          else {
            key = `${c.gender}|${age}`
            if (!groups.has(key)) groups.set(key, { key, gender: c.gender, age, category: categoryFor(c.gender, age, null), sourceTeamIds: [], sameAgeTeamIds: [], defaultCount: 1 })
          }
        } else {
          key = `team|${t.category}`
        }
        if (key) {
          const g = groups.get(key)!
          if (!g.sourceTeamIds.includes(t.id)) g.sourceTeamIds.push(t.id)
        }
        players.push({ ...p, fromTeamId: t.id, fromIndex: c.index, fromLabel: t.category, groupKey: key })
      }
    }
    const sorted = Array.from(groups.values()).sort((a, b) =>
      a.age == null ? 1 : b.age == null ? -1 : b.gender.localeCompare(a.gender) || a.age - b.age,
    )
    return { groups: sorted, players }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceKey, startYear, offset, teams])

  const countOf = (g: Group) => counts[g.key] ?? g.defaultCount
  const planKey = (g: Group, i: number) => `${g.key}#${i}`
  const clubNameOf = (g: Group) =>
    sourceTeams.find((t) => g.sameAgeTeamIds.includes(t.id))?.name ?? sourceTeams[0]?.name ?? g.category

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
    if (countOf(g) === 0) return KEEP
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
  // (und es für leere Mannschaften eine Nachfolgerin gibt)
  const archiveOf = (id: string) => {
    if (id in archive) return archive[id]
    const own = players.filter((p) => p.fromTeamId === id)
    return own.length
      ? own.every((p) => targetOf(p) !== KEEP)
      : groups.some((g) => g.sameAgeTeamIds.includes(id) && countOf(g) > 0)
  }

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
          // Noch leer: Farbe und Trainer-Zugriff von der bisherigen Mannschaft derselben Altersklasse
          const accessFrom = fromTeams.length ? fromTeams : pl.group.sameAgeTeamIds
          const firstSource = sourceTeams.find((t) => t.id === accessFrom[0])
          return {
            category: pl.category,
            name: clubNameOf(pl.group),
            color: firstSource?.color ?? null,
            birthYearFrom: pl.years?.[0] ?? null,
            birthYearTo: pl.years?.[1] ?? null,
            accessFromTeamIds: accessFrom,
            replacesTeamIds: pl.group.age == null ? pl.group.sameAgeTeamIds : [],
            playerIds: ids,
          }
        }),
      moves: players
        .filter((p) => targetOf(p).startsWith('team:'))
        .map((p) => ({ playerId: p.id, teamId: targetOf(p).slice(5) })),
    }
    if (body.teams.length === 0) {
      setBusy(false)
      setErr('Keine neue Mannschaft ausgewählt.')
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

  const unassigned = players.filter((p) => targetOf(p) === KEEP).length

  return (
    <div className="space-y-4">
      <div className="card grid grid-cols-2 md:grid-cols-3 gap-3">
        <div>
          <label className="label">Neue Saison</label>
          <input className="input" value={target} onChange={(e) => setTarget(e.target.value)} />
        </div>
        <div>
          <label className="label">Feld / Halle</label>
          <select className="select" value={seasonType} onChange={(e) => setSeasonType(e.target.value as 'FELD' | 'HALLE' | '')}>
            <option value="">ohne Angabe</option>
            <option value="FELD">Feld</option>
            <option value="HALLE">Halle</option>
          </select>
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

      <div className="card">
        <h3 className="section-title">Diese Mannschaften wechseln in die neue Saison</h3>
        {available.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {[...available].sort(byAge).map((t) => (
              <label key={t.id} className="chip-toggle">
                <input type="checkbox" checked={!skipped[t.id]} onChange={(e) => setSkipped((x) => ({ ...x, [t.id]: !e.target.checked }))} />
                {t.label} <span className="text-ink-tertiary">· {t.players.length}</span>
              </label>
            ))}
          </div>
        ) : (
          <p className="text-sm text-ink-secondary">Keine Jugendmannschaft kann nach {target} wechseln.</p>
        )}
        <label className="text-sm inline-flex items-center gap-2 text-ink-secondary mt-3">
          <input type="checkbox" checked={withAdults} onChange={(e) => { setWithAdults(e.target.checked); setAssign({}) }} />
          Damen und Herren auch in die neue Saison übernehmen
        </label>
        {missing.length > 0 && (
          <div className="mt-3 pt-3 border-t border-border-tertiary">
            <div className="label">Nicht dabei</div>
            <ul className="text-sm text-ink-secondary space-y-0.5">
              {missing.map((m, i) => (
                <li key={i}><span className="font-medium text-ink-primary">{m.label}</span>: {m.reason}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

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
                {[0, 1, 2, 3].map((k) => (
                  <button
                    key={k}
                    type="button"
                    className="chip-toggle"
                    aria-pressed={n === k}
                    onClick={() => setCounts((c) => ({ ...c, [g.key]: k }))}
                  >
                    {k === 0 ? 'keine' : k}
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
          <div className="text-sm mb-2">Diese bisherigen Mannschaften archivieren:</div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 mb-3">
            {sourceTeams.map((t) => (
              <label key={t.id} className="text-sm inline-flex items-center gap-1.5">
                <input type="checkbox" checked={archiveOf(t.id)} onChange={(e) => setArchive((a) => ({ ...a, [t.id]: e.target.checked }))} />
                {t.label}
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

// Weiblich vor männlich, dann nach Altersklasse
function byAge(a: WizardTeam, b: WizardTeam): number {
  const x = parseCategory(a.category)
  const y = parseCategory(b.category)
  return y.gender.localeCompare(x.gender) || (x.age ?? 0) - (y.age ?? 0) || a.label.localeCompare(b.label)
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
