'use client'

import { Fragment, useState } from 'react'
import { useRouter } from 'next/navigation'
import { seasonTypeLabel } from '@/lib/labels'
import { RowMenu } from '@/components/RowMenu'

type Team = {
  id: string
  name: string
  season: string | null
  category: string
  seasonType: string | null
  archived?: boolean
  showSubTeam?: boolean
  showTrainingGroup?: boolean
  showCoachScore?: boolean
  _count?: { players: number; scoutingTargets?: number }
}

const SEASON_TYPES = [
  ['FELD', 'Feld'],
  ['HALLE', 'Halle'],
] as const

function ColumnToggles({
  team,
  onChange,
}: {
  team: Team
  onChange: (key: 'showSubTeam' | 'showTrainingGroup' | 'showCoachScore', value: boolean) => void
}) {
  const items = [
    ['showSubTeam', 'Unterteam'],
    ['showTrainingGroup', 'Trainingsgruppe'],
    ['showCoachScore', 'Coach-Score'],
  ] as const
  return (
    <div>
      <div className="label">Spalten in der Kader-Tabelle</div>
      <div className="flex flex-wrap gap-2">
        {items.map(([key, label]) => (
          <label key={key} className="chip-toggle">
            <input
              type="checkbox"
              checked={team[key] !== false}
              onChange={(e) => onChange(key, e.target.checked)}
            />
            {label}
          </label>
        ))}
      </div>
    </div>
  )
}

export function TeamManager({ teams, canDelete = true }: { teams: Team[]; canDelete?: boolean }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [category, setCategory] = useState('')
  const [season, setSeason] = useState('')
  const [seasonType, setSeasonType] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [editId, setEditId] = useState<string | null>(null)
  const [edit, setEdit] = useState({ name: '', category: '', season: '', seasonType: '' })

  async function create(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const res = await fetch('/api/teams', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, category, season: season.trim() || null, seasonType: seasonType || null }),
    })
    setBusy(false)
    if (res.ok) {
      setName(''); setCategory(''); setSeason(''); setSeasonType('FELD'); setOpen(false)
      router.refresh()
    } else {
      setError((await res.json()).error ?? 'Fehler beim Anlegen')
    }
  }

  async function saveEdit(id: string) {
    setBusy(true)
    setError(null)
    const res = await fetch(`/api/teams/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...edit, season: edit.season.trim() || null, seasonType: edit.seasonType || null }),
    })
    setBusy(false)
    if (res.ok) {
      setEditId(null)
      router.refresh()
    } else {
      setError((await res.json()).error ?? 'Fehler beim Speichern')
    }
  }

  async function setArchived(id: string, archived: boolean) {
    setError(null)
    const res = await fetch(`/api/teams/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ archived }),
    })
    if (res.ok) router.refresh()
    else setError((await res.json()).error ?? 'Fehler')
  }

  async function setColumn(id: string, key: 'showSubTeam' | 'showTrainingGroup' | 'showCoachScore', value: boolean) {
    setError(null)
    const res = await fetch(`/api/teams/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ [key]: value }),
    })
    if (res.ok) router.refresh()
    else setError((await res.json()).error ?? 'Fehler')
  }

  async function remove(id: string, players: number) {
    if (players > 0) {
      if (!confirm(`Team inkl. ${players} Spielerin(nen) und allen deren Daten ENDGÜLTIG löschen?`)) return
      const res = await fetch(`/api/teams/${id}?force=true`, { method: 'DELETE' })
      if (res.ok) router.refresh()
      else setError((await res.json()).error ?? 'Fehler beim Löschen')
      return
    }
    if (!confirm('Team wirklich löschen?')) return
    setError(null)
    const res = await fetch(`/api/teams/${id}`, { method: 'DELETE' })
    if (res.ok) router.refresh()
    else setError((await res.json()).error ?? 'Fehler beim Löschen')
  }

  return (
    <div>
      <div className="card mb-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="section-title mb-0">Mannschaften</h3>
          {!open && (
            <button className="btn btn-primary" onClick={() => setOpen(true)}>+ Mannschaft</button>
          )}
        </div>

        {error && <p className="text-sm text-danger-text mb-3">{error}</p>}

        {open && (
          <form onSubmit={create} className="space-y-2 border border-border-tertiary rounded-md p-3 bg-bg-secondary mb-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2">
              <div>
                <label className="label">Kategorie / Unterteam *</label>
                <input className="input" placeholder="z.B. wU12.1" required value={category} onChange={(e) => setCategory(e.target.value)} />
              </div>
              <div>
                <label className="label">Vereins-/Teamname *</label>
                <input className="input" placeholder="HC Beispiel" required value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div>
                <label className="label">Feld / Halle <span className="text-ink-tertiary">(optional)</span></label>
                <select className="select" value={seasonType} onChange={(e) => setSeasonType(e.target.value)}>
                  <option value="">— keine Angabe —</option>
                  {SEASON_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Saison <span className="text-ink-tertiary">(optional)</span></label>
                <input className="input" placeholder="z.B. 2025/26" value={season} onChange={(e) => setSeason(e.target.value)} />
              </div>
            </div>
            <p className="text-[11px] text-ink-tertiary">
              Die Saison kannst du leer lassen und später ergänzen. Unterteams am besten als eigene
              Kategorie anlegen (z.B. „wU12.1“, „wU12.2“), Feld und Halle getrennt.
            </p>
            <div className="flex gap-2 justify-end">
              <button type="button" className="btn" onClick={() => setOpen(false)}>Abbrechen</button>
              <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? '…' : 'Anlegen'}</button>
            </div>
          </form>
        )}

        {/* Mobil: Karten statt breiter Tabelle */}
        <div className="md:hidden space-y-2">
          {teams.map((t) => (
            <div key={t.id} className="border border-border-tertiary rounded-lg p-3">
              {editId === t.id ? (
                <div className="space-y-2">
                  <div>
                    <label className="label">Kategorie</label>
                    <input className="input" value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })} />
                  </div>
                  <div>
                    <label className="label">Verein</label>
                    <input className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="label">Feld / Halle</label>
                      <select className="select" value={edit.seasonType} onChange={(e) => setEdit({ ...edit, seasonType: e.target.value })}>
                        <option value="">— keine Angabe —</option>
                  {SEASON_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="label">Saison (optional)</label>
                      <input className="input" placeholder="z.B. 2025/26" value={edit.season} onChange={(e) => setEdit({ ...edit, season: e.target.value })} />
                    </div>
                  </div>
                  <ColumnToggles team={t} onChange={(k, v) => setColumn(t.id, k, v)} />
                  <div className="flex gap-2 justify-end">
                    <button className="btn" onClick={() => setEditId(null)}>Abbrechen</button>
                    <button className="btn btn-primary" disabled={busy} onClick={() => saveEdit(t.id)}>Speichern</button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium">
                        {t.category}
                        {t.archived && <span className="pill ml-2">archiviert</span>}
                      </div>
                      <div className="text-xs text-ink-secondary">
                        {t.name}{t.seasonType ? ` · ${seasonTypeLabel(t.seasonType)}` : ''} · {t.season ?? <span className="italic text-ink-tertiary">ohne Saison</span>}
                      </div>
                    </div>
                    <div className="text-right text-xs text-ink-secondary shrink-0">
                      <div>{t._count?.players ?? 0} im Kader</div>
                      <div>{t._count?.scoutingTargets ?? 0} im Scouting</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-3">
                    <button
                      className="btn text-xs"
                      onClick={() => { setEditId(t.id); setEdit({ name: t.name, category: t.category, season: t.season ?? '', seasonType: t.seasonType ?? '' }) }}
                    >
                      Bearbeiten
                    </button>
                    <div className="ml-auto">
                      <RowMenu label={`Aktionen für ${t.category}`}>
                        <button type="button" className="menu-item" onClick={() => setArchived(t.id, !t.archived)}>
                          {t.archived ? 'Reaktivieren' : 'Archivieren'}
                        </button>
                        {canDelete && (
                          <>
                            <div className="menu-sep" />
                            <button type="button" className="menu-item text-danger-text hover:bg-danger-bg" onClick={() => remove(t.id, t._count?.players ?? 0)}>
                              Löschen
                            </button>
                          </>
                        )}
                      </RowMenu>
                    </div>
                  </div>
                </>
              )}
            </div>
          ))}
          {teams.length === 0 && (
            <p className="text-center text-sm text-ink-secondary py-4">Noch keine Mannschaften. Lege oben die erste an.</p>
          )}
        </div>

        <div className="hidden md:block overflow-x-auto -mx-2 px-2">
        <table className="table-list min-w-[760px]">
          <thead>
            <tr><th>Kategorie</th><th>Verein</th><th>Typ</th><th>Saison</th><th className="text-right">Kader</th><th className="text-right">Scouting</th><th></th></tr>
          </thead>
          <tbody>
            {teams.map((t) => (
              <Fragment key={t.id}>
              <tr>
                {editId === t.id ? (
                  <>
                    <td><input className="input" value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })} /></td>
                    <td><input className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></td>
                    <td>
                      <select className="select" value={edit.seasonType} onChange={(e) => setEdit({ ...edit, seasonType: e.target.value })}>
                        <option value="">— keine Angabe —</option>
                  {SEASON_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    </td>
                    <td><input className="input" placeholder="optional" value={edit.season} onChange={(e) => setEdit({ ...edit, season: e.target.value })} /></td>
                    <td className="text-right">{t._count?.players ?? 0}</td>
                    <td className="text-right">{t._count?.scoutingTargets ?? 0}</td>
                    <td className="text-right whitespace-nowrap">
                      <button className="btn btn-primary mr-1" disabled={busy} onClick={() => saveEdit(t.id)}>Speichern</button>
                      <button className="btn" onClick={() => setEditId(null)}>Abbrechen</button>
                    </td>
                  </>
                ) : (
                  <>
                    <td className="font-medium">
                      {t.category}
                      {t.archived && <span className="pill ml-2">archiviert</span>}
                    </td>
                    <td>{t.name}</td>
                    <td>
                      {t.seasonType ? (
                        <span className={`pill ${t.seasonType === 'HALLE' ? 'pill-info' : ''}`}>
                          {seasonTypeLabel(t.seasonType)}
                        </span>
                      ) : (
                        <span className="text-ink-tertiary">—</span>
                      )}
                    </td>
                    <td className={t.season ? 'text-ink-secondary' : 'text-ink-tertiary italic'}>
                      {t.season ?? 'ohne Saison'}
                    </td>
                    <td className="text-right">{t._count?.players ?? 0}</td>
                    <td className="text-right">{t._count?.scoutingTargets ?? 0}</td>
                    <td className="text-right whitespace-nowrap">
                      <button
                        className="btn mr-1 align-middle"
                        onClick={() => { setEditId(t.id); setEdit({ name: t.name, category: t.category, season: t.season ?? '', seasonType: t.seasonType ?? '' }) }}
                      >
                        Bearbeiten
                      </button>
                      <RowMenu label={`Aktionen für ${t.category}`}>
                        <button type="button" className="menu-item" onClick={() => setArchived(t.id, !t.archived)}>
                          {t.archived ? 'Reaktivieren' : 'Archivieren'}
                        </button>
                        {canDelete && (
                          <>
                            <div className="menu-sep" />
                            <button type="button" className="menu-item text-danger-text hover:bg-danger-bg" onClick={() => remove(t.id, t._count?.players ?? 0)}>
                              Löschen
                            </button>
                          </>
                        )}
                      </RowMenu>
                    </td>
                  </>
                )}
              </tr>
              {editId === t.id && (
                <tr>
                  <td colSpan={7} className="bg-bg-secondary/40">
                    <ColumnToggles team={t} onChange={(k, v) => setColumn(t.id, k, v)} />
                  </td>
                </tr>
              )}
              </Fragment>
            ))}
            {teams.length === 0 && (
              <tr><td colSpan={7} className="text-center text-ink-secondary py-4">Noch keine Mannschaften. Lege oben die erste an.</td></tr>
            )}
          </tbody>
        </table>
        </div>
      </div>
    </div>
  )
}
