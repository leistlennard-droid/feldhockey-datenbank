'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { teamLabel } from '@/lib/labels'

type Team = { id: string; name: string; category: string; season: string | null; seasonType: string | null }
type Result = { total: number; created: number; skipped: { name: string; reason: string }[] }

export function SpondImport({ teams }: { teams: Team[] }) {
  const router = useRouter()
  const fileRef = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [teamId, setTeamId] = useState(teams[0]?.id ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<Result | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setResult(null)
    const f = fileRef.current?.files?.[0]
    if (!teamId) { setError('Bitte ein Hauptteam wählen.'); return }
    if (!f) { setError('Bitte eine .xlsx-Datei wählen.'); return }
    const fd = new FormData()
    fd.append('teamId', teamId)
    fd.append('file', f)
    setBusy(true)
    const res = await fetch('/api/import/spond', { method: 'POST', body: fd })
    setBusy(false)
    if (res.ok) {
      setResult(await res.json())
      router.refresh()
    } else {
      setError((await res.json()).error ?? 'Import fehlgeschlagen')
    }
  }

  if (!open) {
    return (
      <div className="card mb-4 flex flex-col sm:flex-row sm:items-center gap-2">
        <div className="flex-1 text-sm">
          <div className="font-medium">Spond-Import</div>
          <div className="text-ink-secondary text-xs">
            Ganze Mannschaft aus der Spond-Mitgliederliste (Excel) übernehmen.
          </div>
        </div>
        <button className="btn shrink-0" onClick={() => setOpen(true)}>
          Excel importieren
        </button>
      </div>
    )
  }

  return (
    <div className="card mb-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="section-title mb-0">Spond-Import — ganzes Team aus Excel</h3>
        <button className="btn" onClick={() => { setOpen(false); setResult(null); setError(null) }}>Schließen</button>
      </div>
      <p className="text-xs text-ink-secondary mb-3">
        Lege zuerst das <strong>Hauptteam</strong> an (unter „Mannschaften“, z.B. „wU12“),
        wähle es hier und lade die Mitglieder-Excel hoch. Erwartete Spalten: <em>Name des
        Kindes, Mobilnummer des Kindes, Geburtsdatum, Rückennummer</em> sowie Unterteam-Spalten
        (z.B. „wU12,1"), die mit „X" markiert sind. Bereits vorhandene Spielerinnen (Name +
        Geburtsdatum) werden übersprungen.
      </p>

      {error && <p className="text-sm text-danger-text mb-2">{error}</p>}

      <form onSubmit={submit} className="space-y-2">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          <div>
            <label className="label">Hauptteam *</label>
            <select className="select" value={teamId} onChange={(e) => setTeamId(e.target.value)}>
              {teams.length === 0 && <option value="">— erst ein Team anlegen —</option>}
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {teamLabel(t)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Excel-Datei (.xlsx) *</label>
            <input ref={fileRef} type="file" accept=".xlsx" className="input" />
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" className="btn btn-primary" disabled={busy || teams.length === 0}>
            {busy ? 'Importiere…' : 'Importieren'}
          </button>
        </div>
      </form>

      {result && (
        <div className="mt-3 border-t border-border-tertiary pt-3">
          <p className="text-sm">
            <strong>{result.created}</strong> Spielerinnen angelegt
            {' '}(von {result.total} Zeilen · {result.skipped.length} übersprungen).
          </p>
          {result.skipped.length > 0 && (
            <details className="mt-2">
              <summary className="text-xs text-ink-secondary cursor-pointer">
                Übersprungene anzeigen ({result.skipped.length})
              </summary>
              <ul className="text-xs text-ink-secondary mt-1 space-y-0.5 max-h-48 overflow-auto">
                {result.skipped.map((s, i) => (
                  <li key={i}>{s.name} — {s.reason}</li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </div>
  )
}
