'use client'

import { Fragment, useState } from 'react'
import { useRouter } from 'next/navigation'

type AreaRow = { key: string; label: string; view: boolean; edit: boolean }
type RoleBlock = { role: string; label: string; areas: AreaRow[] }

export function AdminPermissions({ initial }: { initial: RoleBlock[] }) {
  const router = useRouter()
  const [blocks, setBlocks] = useState<RoleBlock[]>(initial)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  function toggle(roleIdx: number, areaIdx: number, field: 'view' | 'edit', value: boolean) {
    setBlocks((prev) => {
      const next = prev.map((b) => ({ ...b, areas: b.areas.map((a) => ({ ...a })) }))
      const area = next[roleIdx].areas[areaIdx]
      area[field] = value
      // Bearbeiten setzt Sehen voraus
      if (field === 'edit' && value) area.view = true
      if (field === 'view' && !value) area.edit = false
      return next
    })
  }

  async function save() {
    setBusy(true); setMsg(null); setErr(null)
    const entries = blocks.flatMap((b) =>
      b.areas.map((a) => ({ role: b.role, area: a.key, canView: a.view, canEdit: a.edit })),
    )
    const res = await fetch('/api/permissions', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entries }),
    })
    setBusy(false)
    if (res.ok) {
      setMsg('Gespeichert. Änderungen greifen ab dem nächsten Seitenaufruf der jeweiligen Nutzer.')
      router.refresh()
    } else {
      setErr((await res.json().catch(() => ({}))).error ?? 'Fehler beim Speichern')
    }
  }

  return (
    <div className="space-y-4">
      {err && <p className="text-sm text-danger-text">{err}</p>}
      {msg && <p className="text-sm text-success-text">{msg}</p>}

      <div className="card p-0 overflow-x-auto">
        <table className="table-list min-w-[640px]">
          <thead>
            <tr>
              <th>Bereich</th>
              {blocks.map((b) => (
                <th key={b.role} className="text-center" colSpan={2}>{b.label}</th>
              ))}
            </tr>
            <tr>
              <th></th>
              {blocks.map((b) => (
                <Fragment key={b.role}>
                  <th className="text-center text-[11px] font-normal text-ink-secondary">Sehen</th>
                  <th className="text-center text-[11px] font-normal text-ink-secondary">Bearbeiten</th>
                </Fragment>
              ))}
            </tr>
          </thead>
          <tbody>
            {blocks[0].areas.map((_, areaIdx) => (
              <tr key={blocks[0].areas[areaIdx].key}>
                <td className="font-medium">{blocks[0].areas[areaIdx].label}</td>
                {blocks.map((b, roleIdx) => {
                  const a = b.areas[areaIdx]
                  return (
                    <Fragment key={`${b.role}-${a.key}`}>
                      <td className="text-center">
                        <input
                          type="checkbox"
                          checked={a.view}
                          onChange={(e) => toggle(roleIdx, areaIdx, 'view', e.target.checked)}
                        />
                      </td>
                      <td className="text-center">
                        <input
                          type="checkbox"
                          checked={a.edit}
                          onChange={(e) => toggle(roleIdx, areaIdx, 'edit', e.target.checked)}
                        />
                      </td>
                    </Fragment>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center gap-2">
        <button className="btn btn-primary" disabled={busy} onClick={save}>
          {busy ? '…' : 'Speichern'}
        </button>
        <span className="text-xs text-ink-tertiary">Admin hat immer vollen Zugriff (nicht einstellbar).</span>
      </div>
    </div>
  )
}
