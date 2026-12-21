'use client'

import { useEffect, useState } from 'react'

type TeamOpt = { id: string; label: string }
type User = {
  id: string
  email: string
  name: string
  role: string
  allowedTeamIds: string[]
  isActive: boolean
  lastLoginAt: string | null
  canLogin: boolean
}

const ROLES: [string, string][] = [
  ['ADMIN', 'Admin'],
  ['COACH', 'Trainer'],
  ['PHYSIO', 'Physio'],
  ['VIEWER', 'Nur-Lesen'],
]
const roleLabel = (r: string) => ROLES.find(([v]) => v === r)?.[1] ?? r

export function AdminUsers({ teams }: { teams: TeamOpt[] }) {
  const [users, setUsers] = useState<User[]>([])
  const [err, setErr] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // Formular (neu)
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [role, setRole] = useState('COACH')
  const [pw, setPw] = useState('')
  const [teamSel, setTeamSel] = useState<Set<string>>(new Set())

  // Team-Dropdown pro Zeile
  const [teamOpen, setTeamOpen] = useState<string | null>(null)
  const [teamDraft, setTeamDraft] = useState<Set<string>>(new Set())

  async function load() {
    const r = await fetch('/api/admin/users')
    if (r.ok) setUsers(await r.json())
    else setErr((await r.json().catch(() => ({}))).error ?? 'Fehler beim Laden')
  }
  useEffect(() => { load() }, [])

  function toggleTeam(id: string) {
    setTeamSel((cur) => {
      const n = new Set(cur)
      n.has(id) ? n.delete(id) : n.add(id)
      return n
    })
  }

  async function create(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setErr(null); setMsg(null)
    const r = await fetch('/api/admin/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email, name, role, password: pw,
        allowedTeamIds: role === 'ADMIN' ? [] : [...teamSel],
      }),
    })
    setBusy(false)
    if (r.ok) {
      setMsg('Benutzer angelegt.')
      setEmail(''); setName(''); setRole('COACH'); setPw(''); setTeamSel(new Set())
      load()
    } else setErr((await r.json()).error ?? 'Fehler')
  }

  async function patch(id: string, body: Record<string, unknown>, note?: string) {
    setErr(null); setMsg(null)
    const r = await fetch(`/api/admin/users/${id}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    })
    if (r.ok) { if (note) setMsg(note); load() }
    else setErr((await r.json()).error ?? 'Fehler')
  }
  async function del(id: string, name: string) {
    if (!confirm(`Benutzer „${name}" löschen?`)) return
    const r = await fetch(`/api/admin/users/${id}`, { method: 'DELETE' })
    if (r.ok) load()
    else setErr((await r.json()).error ?? 'Fehler')
  }
  async function resetPw(id: string) {
    const np = prompt('Neues Passwort (min. 6 Zeichen):')
    if (!np) return
    patch(id, { password: np }, 'Passwort gesetzt.')
  }
  function openTeamPicker(u: User) {
    setTeamOpen(u.id)
    setTeamDraft(new Set(u.allowedTeamIds))
  }
  function toggleDraft(id: string) {
    setTeamDraft((cur) => {
      const n = new Set(cur)
      n.has(id) ? n.delete(id) : n.add(id)
      return n
    })
  }
  function saveTeams(id: string) {
    patch(id, { allowedTeamIds: [...teamDraft] }, 'Team-Zugriff aktualisiert.')
    setTeamOpen(null)
  }

  return (
    <div className="space-y-4">
      {err && <p className="text-sm text-danger-text">{err}</p>}
      {msg && <p className="text-sm text-success-text">{msg}</p>}

      <form onSubmit={create} className="card space-y-2">
        <h3 className="section-title">Neuer Benutzer</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          <div><label className="label">E-Mail *</label>
            <input type="email" className="input" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <div><label className="label">Name *</label>
            <input className="input" required value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div><label className="label">Rolle</label>
            <select className="select" value={role} onChange={(e) => setRole(e.target.value)}>
              {ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select></div>
          <div><label className="label">Passwort *</label>
            <input type="text" className="input" required minLength={6} value={pw} onChange={(e) => setPw(e.target.value)} placeholder="min. 6 Zeichen" /></div>
        </div>
        {role !== 'ADMIN' && (
          <div>
            <label className="label">Teams (keine Auswahl = alle)</label>
            <div className="flex flex-wrap gap-1.5">
              {teams.map((t) => (
                <label key={t.id} className={`text-xs px-2 py-1 rounded-full border cursor-pointer ${teamSel.has(t.id) ? 'bg-accent text-white border-accent' : 'border-border-tertiary text-ink-secondary'}`}>
                  <input type="checkbox" className="hidden" checked={teamSel.has(t.id)} onChange={() => toggleTeam(t.id)} />
                  {t.label}
                </label>
              ))}
              {teams.length === 0 && <span className="text-xs text-ink-tertiary">Keine Teams vorhanden.</span>}
            </div>
          </div>
        )}
        <div className="flex justify-end">
          <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? '…' : 'Anlegen'}</button>
        </div>
      </form>

      <div className="card">
        <h3 className="section-title">Benutzer ({users.length})</h3>
        <div className="overflow-x-auto -mx-4 px-4">
          <table className="table-list min-w-[720px]">
            <thead>
              <tr><th>Name</th><th>E-Mail</th><th>Rolle</th><th>Teams</th><th>Status</th><th></th></tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>
                    <input
                      defaultValue={u.name}
                      className="input py-1 text-sm min-w-[120px]"
                      title="Name — Enter zum Speichern"
                      onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }}
                      onBlur={(e) => {
                        const v = e.target.value.trim()
                        if (v && v !== u.name) patch(u.id, { name: v }, 'Name geändert.')
                      }}
                    />
                  </td>
                  <td>
                    <input
                      type="email"
                      defaultValue={u.email}
                      className="input py-1 text-sm min-w-[180px]"
                      title="E-Mail — Enter zum Speichern"
                      onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }}
                      onBlur={(e) => {
                        const v = e.target.value.trim().toLowerCase()
                        if (v && v !== u.email) patch(u.id, { email: v }, 'E-Mail geändert.')
                      }}
                    />
                  </td>
                  <td>
                    <select
                      className="select py-1 text-xs max-w-[110px]"
                      value={u.role}
                      onChange={(e) => patch(u.id, { role: e.target.value }, 'Rolle geändert.')}
                    >
                      {ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </td>
                  <td className="text-xs text-ink-secondary">
                    {u.role === 'ADMIN' ? (
                      'alle'
                    ) : (
                      <div className="relative inline-block">
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-border-tertiary hover:bg-bg-secondary"
                          onClick={() => (teamOpen === u.id ? setTeamOpen(null) : openTeamPicker(u))}
                        >
                          {u.allowedTeamIds.length === 0 ? 'alle Teams' : `${u.allowedTeamIds.length} Team(s)`}
                          <span className="text-[9px] text-ink-tertiary">▾</span>
                        </button>
                        {teamOpen === u.id && (
                          <>
                            <button
                              aria-hidden
                              tabIndex={-1}
                              className="fixed inset-0 z-10 cursor-default"
                              onClick={() => setTeamOpen(null)}
                            />
                            <div className="absolute left-0 z-20 mt-1 w-56 max-h-64 overflow-auto rounded-md border border-border-tertiary bg-bg-primary shadow-lg p-2">
                              <div className="text-[10px] text-ink-tertiary mb-1">
                                Keine Auswahl = alle Teams
                              </div>
                              {teams.map((t) => (
                                <label key={t.id} className="flex items-center gap-2 px-1 py-1 rounded hover:bg-bg-secondary cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={teamDraft.has(t.id)}
                                    onChange={() => toggleDraft(t.id)}
                                  />
                                  <span className="text-xs">{t.label}</span>
                                </label>
                              ))}
                              {teams.length === 0 && (
                                <div className="text-xs text-ink-tertiary px-1 py-1">Keine Teams.</div>
                              )}
                              <div className="flex justify-end gap-1 mt-2 pt-2 border-t border-border-tertiary">
                                <button className="btn text-xs" onClick={() => setTeamOpen(null)}>Abbrechen</button>
                                <button className="btn btn-primary text-xs" onClick={() => saveTeams(u.id)}>Speichern</button>
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </td>
                  <td>
                    {u.isActive
                      ? <span className="pill pill-success">aktiv</span>
                      : <span className="pill">inaktiv</span>}
                  </td>
                  <td className="text-right whitespace-nowrap space-x-1">
                    <button className="btn text-xs" onClick={() => resetPw(u.id)}>Passwort</button>
                    <button className="btn text-xs" onClick={() => patch(u.id, { isActive: !u.isActive }, 'Status geändert.')}>
                      {u.isActive ? 'Deaktivieren' : 'Aktivieren'}
                    </button>
                    <button className="btn text-xs" onClick={() => del(u.id, u.name)}>×</button>
                  </td>
                </tr>
              ))}
              {users.length === 0 && <tr><td colSpan={6} className="text-center text-ink-secondary py-4">Noch keine Benutzer.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
