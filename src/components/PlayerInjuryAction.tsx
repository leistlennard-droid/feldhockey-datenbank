'use client'

import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { ABSENCE_TYPES, formatDate } from '@/lib/labels'

type Phase = 'loading' | 'create' | 'verlauf'

const STATUS_TO_TYPE: Record<string, string> = { INJURED: 'INJURY', ILL: 'ILLNESS' }

export function PlayerInjuryAction({
  playerId,
  playerName,
  status,
  variant = 'button',
}: {
  playerId: string
  playerName: string
  status: string
  // 'menu' = als Eintrag im „…“-Zeilenmenü darstellen
  variant?: 'button' | 'menu'
}) {
  const router = useRouter()
  const isOut = status === 'INJURED' || status === 'ILL'

  const [open, setOpen] = useState(false)
  const [phase, setPhase] = useState<Phase>('create')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [okMsg, setOkMsg] = useState<string | null>(null)
  const [absenceId, setAbsenceId] = useState<string | null>(null)
  const [absInfo, setAbsInfo] = useState<string>('')

  const today = () => new Date().toISOString().slice(0, 10)
  const [c, setC] = useState({
    type: STATUS_TO_TYPE[status] ?? 'INJURY',
    startDate: today(),
    expectedReturn: '',
    diagnosis: '',
    notes: '',
  })
  const [u, setU] = useState({ date: today(), note: '', expectedReturn: '' })

  async function launch(e: React.MouseEvent) {
    e.stopPropagation()
    setOpen(true)
    setError(null)
    setOkMsg(null)
    setU({ date: today(), note: '', expectedReturn: '' })
    if (isOut) {
      setPhase('loading')
      const res = await fetch(`/api/absences?playerId=${playerId}`)
      const list: any[] = res.ok ? await res.json() : []
      const openAbs = list
        .filter((a) => !a.actualReturn)
        .sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime())[0]
      if (openAbs) {
        setAbsenceId(openAbs.id)
        setAbsInfo(
          `${openAbs.diagnosis ?? 'Ausfall'} · seit ${formatDate(openAbs.startDate)}`,
        )
        setPhase('verlauf')
      } else {
        setC({ type: STATUS_TO_TYPE[status] ?? 'INJURY', startDate: today(), expectedReturn: '', diagnosis: '', notes: '' })
        setPhase('create')
      }
    } else {
      setC({ type: 'INJURY', startDate: today(), expectedReturn: '', diagnosis: '', notes: '' })
      setPhase('create')
    }
  }

  function close() {
    setOpen(false)
    setAbsenceId(null)
    setError(null)
    setOkMsg(null)
  }

  async function createInjury(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const res = await fetch('/api/absences', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerId,
        type: c.type,
        startDate: c.startDate,
        expectedReturn: c.expectedReturn || null,
        diagnosis: c.diagnosis || null,
        notes: c.notes || null,
      }),
    })
    setBusy(false)
    if (res.ok) {
      const a = await res.json()
      setAbsenceId(a.id)
      setAbsInfo(`${c.diagnosis || 'Ausfall'} · seit ${formatDate(c.startDate)}`)
      setOkMsg('Verletzung angelegt. Jetzt Verlauf erfassen (optional).')
      setPhase('verlauf')
      router.refresh()
    } else {
      setError((await res.json()).error ?? 'Fehler beim Speichern')
    }
  }

  async function addUpdate(e: React.FormEvent) {
    e.preventDefault()
    if (!absenceId || !u.note.trim()) return
    setBusy(true)
    setError(null)
    const res = await fetch('/api/absence-updates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ absenceId, date: u.date, note: u.note, expectedReturn: u.expectedReturn || null }),
    })
    setBusy(false)
    if (res.ok) {
      setU({ date: today(), note: '', expectedReturn: '' })
      setOkMsg('Verlaufseintrag gespeichert.')
      router.refresh()
    } else {
      setError((await res.json()).error ?? 'Fehler beim Speichern')
    }
  }

  return (
    <>
      {variant === 'menu' ? (
        <button type="button" className="menu-item" onClick={launch}>
          {isOut ? 'Verletzungsverlauf' : 'Verletzung / Krankheit eintragen'}
        </button>
      ) : (
        <button
          className={`btn text-xs ${isOut ? 'btn-primary' : ''}`}
          onClick={launch}
        >
          {isOut ? 'Verlauf' : '+ Verletzung'}
        </button>
      )}

      {open && createPortal(
        <div
          className="fixed inset-0 z-[60] bg-black/30 backdrop-blur-[2px] flex items-start justify-center p-4 overflow-y-auto"
          onClick={(e) => { e.stopPropagation(); close() }}
        >
          <div
            className="card w-full max-w-xl mt-16"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="section-title mb-0">
                {phase === 'verlauf' ? 'Verlauf' : 'Verletzung erfassen'} — {playerName}
              </h3>
              <button className="btn" onClick={close}>Schließen</button>
            </div>

            {error && <p className="text-sm text-danger-text mb-2">{error}</p>}
            {okMsg && <p className="text-sm text-success-text mb-2">{okMsg}</p>}

            {phase === 'loading' && (
              <p className="text-sm text-ink-secondary py-4">Lade aktuellen Ausfall…</p>
            )}

            {phase === 'create' && (
              <form onSubmit={createInjury} className="space-y-2">
                {isOut && (
                  <p className="text-xs text-warn-text">
                    Für {playerName} ist noch kein Ausfall-Eintrag hinterlegt — lege ihn an,
                    um den Verlauf zu pflegen.
                  </p>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="label">Art *</label>
                    <select className="select" value={c.type} onChange={(e) => setC({ ...c, type: e.target.value })}>
                      {ABSENCE_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="label">Beginn *</label>
                    <input type="date" className="input" required value={c.startDate} onChange={(e) => setC({ ...c, startDate: e.target.value })} />
                  </div>
                </div>
                <div>
                  <label className="label">Voraussichtlich zurück</label>
                  <input type="date" className="input" value={c.expectedReturn} onChange={(e) => setC({ ...c, expectedReturn: e.target.value })} />
                </div>
                <div>
                  <label className="label">Diagnose</label>
                  <input className="input" placeholder="z.B. Innenbandanriss li. Knie" value={c.diagnosis} onChange={(e) => setC({ ...c, diagnosis: e.target.value })} />
                </div>
                <div>
                  <label className="label">Notiz</label>
                  <textarea className="textarea" rows={2} value={c.notes} onChange={(e) => setC({ ...c, notes: e.target.value })} />
                </div>
                <div className="flex justify-end">
                  <button type="submit" className="btn btn-primary" disabled={busy}>
                    {busy ? '…' : 'Verletzung anlegen'}
                  </button>
                </div>
              </form>
            )}

            {phase === 'verlauf' && (
              <div className="space-y-3">
                {absInfo && <p className="text-xs text-ink-secondary">Ausfall: {absInfo}</p>}
                <form onSubmit={addUpdate} className="space-y-2 border border-border-tertiary rounded-md p-3 bg-bg-secondary">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="label">Datum</label>
                      <input type="date" className="input" value={u.date} onChange={(e) => setU({ ...u, date: e.target.value })} />
                    </div>
                    <div>
                      <label className="label">Neue Prognose (optional)</label>
                      <input type="date" className="input" value={u.expectedReturn} onChange={(e) => setU({ ...u, expectedReturn: e.target.value })} />
                    </div>
                  </div>
                  <div>
                    <label className="label">Notiz *</label>
                    <input className="input" required placeholder="z.B. Belastungssteigerung, schmerzfrei beim Laufen" value={u.note} onChange={(e) => setU({ ...u, note: e.target.value })} />
                  </div>
                  <div className="flex justify-end">
                    <button type="submit" className="btn btn-primary" disabled={busy}>
                      {busy ? '…' : 'Verlaufseintrag speichern'}
                    </button>
                  </div>
                </form>
                <div className="flex justify-end">
                  <button className="btn" onClick={close}>Fertig</button>
                </div>
              </div>
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}
