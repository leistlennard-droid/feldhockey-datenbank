'use client'

import { useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'

type RosterPlayer = { id: string; name: string; subTeam: string }
type Result = { rows: number; created: number; skipped: { name: string; reason: string }[] }

export function AthleticTemplateIO({ roster }: { roster: RosterPlayer[] }) {
  const router = useRouter()
  const fileRef = useRef<HTMLInputElement>(null)

  const [exportOpen, setExportOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [sel, setSel] = useState<Set<string>>(() => new Set(roster.map((p) => p.id)))
  const [q, setQ] = useState('')

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<Result | null>(null)

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase()
    return s
      ? roster.filter((p) => `${p.name} ${p.subTeam}`.toLowerCase().includes(s))
      : roster
  }, [roster, q])

  function toggle(id: string) {
    setSel((cur) => {
      const n = new Set(cur)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  }
  const allIds = roster.map((p) => p.id)
  const exportHref =
    sel.size === 0
      ? '#'
      : sel.size === roster.length
        ? '/api/export/athletic-template'
        : `/api/export/athletic-template?ids=${encodeURIComponent([...sel].join(','))}`

  async function submitImport(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setResult(null)
    const f = fileRef.current?.files?.[0]
    if (!f) { setError('Bitte die ausgefüllte Vorlage (.xlsx oder .csv) wählen.'); return }
    const fd = new FormData()
    fd.append('file', f)
    setBusy(true)
    const res = await fetch('/api/import/athletic', { method: 'POST', body: fd })
    setBusy(false)
    if (res.ok) {
      setResult(await res.json())
      router.refresh()
    } else {
      setError((await res.json()).error ?? 'Import fehlgeschlagen')
    }
  }

  return (
    <div className="flex flex-col items-stretch sm:items-end gap-2">
      <div className="flex gap-2">
        <button
          type="button"
          className="btn"
          onClick={() => { setExportOpen((o) => !o); setImportOpen(false) }}
        >
          Vorlage exportieren (Excel)
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => { setImportOpen((o) => !o); setExportOpen(false) }}
        >
          Werte importieren
        </button>
      </div>

      {exportOpen && (
        <div className="card w-full sm:w-[420px] text-left">
          <div className="flex items-center justify-between mb-2">
            <h3 className="section-title mb-0">Teilnehmerinnen wählen</h3>
            <button
              className="btn"
              onClick={() => setExportOpen(false)}
            >
              Schließen
            </button>
          </div>
          <p className="text-xs text-ink-secondary mb-2">
            Wer am Testtag dabei ist, bleibt angehakt. Die Vorlage enthält nur
            <strong> Name</strong> (plus technische Spalte „Spieler-ID" — bitte
            nicht ändern) und je Test V1/V2.
          </p>

          <input
            className="input mb-2"
            placeholder="Spielerin suchen…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="text-ink-secondary">{sel.size} von {roster.length} ausgewählt</span>
            <div className="flex gap-2">
              <button type="button" className="hover:underline" onClick={() => setSel(new Set(allIds))}>Alle</button>
              <button type="button" className="hover:underline" onClick={() => setSel(new Set())}>Keine</button>
            </div>
          </div>

          <div className="max-h-60 overflow-auto rounded-md border border-border-tertiary divide-y divide-border-tertiary">
            {filtered.map((p) => (
              <label key={p.id} className="flex items-center gap-2 px-2 py-1.5 text-sm cursor-pointer hover:bg-bg-secondary">
                <input
                  type="checkbox"
                  checked={sel.has(p.id)}
                  onChange={() => toggle(p.id)}
                />
                <span className="flex-1">{p.name}</span>
                {p.subTeam && <span className="text-xs text-ink-tertiary">{p.subTeam}</span>}
              </label>
            ))}
            {filtered.length === 0 && (
              <div className="px-2 py-3 text-sm text-ink-secondary text-center">Keine Treffer</div>
            )}
          </div>

          <div className="flex justify-end mt-3">
            <a
              href={exportHref}
              className={`btn btn-primary ${sel.size === 0 ? 'pointer-events-none opacity-50' : ''}`}
              aria-disabled={sel.size === 0}
            >
              {sel.size} exportieren
            </a>
          </div>
        </div>
      )}

      {importOpen && (
        <div className="card w-full sm:w-[420px] text-left">
          <div className="flex items-center justify-between mb-2">
            <h3 className="section-title mb-0">Testtag-Werte importieren</h3>
            <button
              className="btn"
              onClick={() => { setImportOpen(false); setResult(null); setError(null) }}
            >
              Schließen
            </button>
          </div>
          <p className="text-xs text-ink-secondary mb-3">
            Trage am Testtag pro Spalte die Werte ein (2 Versuche je Test, Dezimal
            mit Komma oder Punkt — der bessere zählt), speichere als <em>.xlsx</em>
            und lade sie hier hoch. Die Spalte <strong>Spieler-ID</strong> nicht
            ändern. Bereits identisch erfasste Werte werden übersprungen.
          </p>

          {error && <p className="text-sm text-danger-text mb-2">{error}</p>}

          <form onSubmit={submitImport} className="space-y-2">
            <input ref={fileRef} type="file" accept=".xlsx,.csv" className="input" />
            <div className="flex justify-end">
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? 'Importiere…' : 'Importieren'}
              </button>
            </div>
          </form>

          {result && (
            <div className="mt-3 border-t border-border-tertiary pt-3">
              <p className="text-sm">
                <strong>{result.created}</strong> Werte erfasst
                {' '}(aus {result.rows} Zeilen · {result.skipped.length} übersprungen).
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
      )}
    </div>
  )
}
