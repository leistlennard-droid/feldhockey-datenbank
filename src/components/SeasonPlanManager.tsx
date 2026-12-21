'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  WEEKDAYS,
  PLAN_PHASE_KINDS,
  PLAN_INTENSITY,
  PLAN_KEYDATE_TYPES,
  type MicroSlot,
} from '@/lib/labels'

function mondayOf(d = new Date()): string {
  const x = new Date(d)
  const day = (x.getDay() + 6) % 7 // Mo=0
  x.setDate(x.getDate() - day)
  return x.toISOString().slice(0, 10)
}

function Section({
  title,
  children,
  defaultOpen = false,
}: {
  title: string
  children: React.ReactNode
  defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="card">
      <button
        type="button"
        className="w-full flex items-center justify-between"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        <h3 className="section-title mb-0">{title}</h3>
        <span className="text-ink-tertiary text-sm">{open ? '▾' : '▸'}</span>
      </button>
      {open && <div className="mt-3">{children}</div>}
    </div>
  )
}

export function SeasonPlanManager({
  planId,
  initialMicro,
}: {
  planId: string
  initialMicro: MicroSlot[]
}) {
  const router = useRouter()
  const [micro, setMicro] = useState<MicroSlot[]>(initialMicro)
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  // Phase
  const [pName, setPName] = useState('')
  const [pKind, setPKind] = useState('AUFBAU')
  const [pStart, setPStart] = useState('')
  const [pEnd, setPEnd] = useState('')
  const [pInt, setPInt] = useState('MED')
  // Keydate
  const [kDate, setKDate] = useState('')
  const [kLabel, setKLabel] = useState('')
  const [kType, setKType] = useState('SPIEL')
  // Rollout
  const [weekStart, setWeekStart] = useState(mondayOf())

  function setSlot(i: number, k: keyof MicroSlot, v: string) {
    setMicro((m) =>
      m.map((s, idx) =>
        idx === i ? { ...s, [k]: k === 'load' ? (v === '' ? null : Number(v)) : v } : s,
      ),
    )
  }

  async function call(tag: string, url: string, method: string, body?: unknown) {
    setBusy(tag); setMsg(null); setErr(null)
    const res = await fetch(url, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    })
    setBusy('')
    if (res.ok) {
      const j = await res.json().catch(() => ({}))
      setMsg(
        tag === 'rollout'
          ? `Woche ausgerollt: ${j.created} Einheiten (${j.skipped} übersprungen).`
          : 'Gespeichert.',
      )
      router.refresh()
      return true
    }
    setErr((await res.json().catch(() => ({}))).error ?? 'Fehler')
    return false
  }

  return (
    <div className="space-y-4">
      {msg && <p className="text-sm text-success-text">{msg}</p>}
      {err && <p className="text-sm text-danger-text">{err}</p>}

      {/* Mikrozyklus-Vorlage */}
      <Section title="Mikrozyklus-Vorlage (Wochenmuster)">
        <div className="overflow-x-auto -mx-4 px-4">
          <table className="table-list min-w-[560px]">
            <thead>
              <tr><th>Tag</th><th>Einheit</th><th>Schwerpunkt</th><th className="text-right">Last (1–10)</th></tr>
            </thead>
            <tbody>
              {micro.map((s, i) => (
                <tr key={s.weekday}>
                  <td className="font-medium">{WEEKDAYS[s.weekday - 1]}</td>
                  <td><input className="input py-1" value={s.label} onChange={(e) => setSlot(i, 'label', e.target.value)} /></td>
                  <td><input className="input py-1" value={s.focus} onChange={(e) => setSlot(i, 'focus', e.target.value)} /></td>
                  <td className="text-right">
                    <input type="number" min={0} max={10} className="input py-1 w-20 text-right"
                      value={s.load ?? ''} onChange={(e) => setSlot(i, 'load', e.target.value)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex justify-end mt-2">
          <button className="btn btn-primary" disabled={busy === 'micro'}
            onClick={() => call('micro', `/api/season-plans/${planId}`, 'PATCH', { microTemplate: micro })}>
            {busy === 'micro' ? '…' : 'Vorlage speichern'}
          </button>
        </div>
      </Section>

      <div className="grid md:grid-cols-2 gap-4">
        {/* Phase hinzufügen */}
        <Section title="Phase hinzufügen (Makro)">
          <div className="grid grid-cols-2 gap-2">
            <div><label className="label">Name *</label>
              <input className="input" value={pName} onChange={(e) => setPName(e.target.value)} /></div>
            <div><label className="label">Art</label>
              <select className="select" value={pKind} onChange={(e) => setPKind(e.target.value)}>
                {PLAN_PHASE_KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select></div>
            <div><label className="label">Von</label>
              <input type="date" className="input" value={pStart} onChange={(e) => setPStart(e.target.value)} /></div>
            <div><label className="label">Bis</label>
              <input type="date" className="input" value={pEnd} onChange={(e) => setPEnd(e.target.value)} /></div>
            <div><label className="label">Intensität</label>
              <select className="select" value={pInt} onChange={(e) => setPInt(e.target.value)}>
                {PLAN_INTENSITY.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select></div>
          </div>
          <div className="flex justify-end mt-2">
            <button className="btn" disabled={busy === 'phase'}
              onClick={async () => {
                if (!pName || !pStart || !pEnd) { setErr('Name, Von, Bis nötig.'); return }
                const ok = await call('phase', `/api/season-plans/${planId}/phases`, 'POST',
                  { name: pName, kind: pKind, startDate: pStart, endDate: pEnd, intensity: pInt })
                if (ok) { setPName(''); setPStart(''); setPEnd('') }
              }}>
              {busy === 'phase' ? '…' : 'Phase anlegen'}
            </button>
          </div>
        </Section>

        {/* Schlüsseltermin */}
        <Section title="Schlüsseltermin hinzufügen">
          <div className="grid grid-cols-2 gap-2">
            <div><label className="label">Datum *</label>
              <input type="date" className="input" value={kDate} onChange={(e) => setKDate(e.target.value)} /></div>
            <div><label className="label">Art</label>
              <select className="select" value={kType} onChange={(e) => setKType(e.target.value)}>
                {PLAN_KEYDATE_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select></div>
            <div className="col-span-2"><label className="label">Bezeichnung *</label>
              <input className="input" value={kLabel} onChange={(e) => setKLabel(e.target.value)} placeholder="Heimspiel vs. HC Nord" /></div>
          </div>
          <div className="flex justify-end mt-2">
            <button className="btn" disabled={busy === 'kd'}
              onClick={async () => {
                if (!kDate || !kLabel) { setErr('Datum & Bezeichnung nötig.'); return }
                const ok = await call('kd', `/api/season-plans/${planId}/keydates`, 'POST',
                  { date: kDate, label: kLabel, type: kType })
                if (ok) { setKDate(''); setKLabel('') }
              }}>
              {busy === 'kd' ? '…' : 'Termin anlegen'}
            </button>
          </div>
        </Section>
      </div>

      {/* Woche ausrollen */}
      <div className="card flex flex-col sm:flex-row sm:items-end gap-3">
        <div className="flex-1">
          <h3 className="section-title">Woche ausrollen</h3>
          <p className="text-xs text-ink-secondary">
            Erzeugt aus der Mikrozyklus-Vorlage konkrete Trainingseinheiten ab dem gewählten Montag.
            Phase wird automatisch nach Datum zugeordnet. Schon vorhandene Einheiten werden übersprungen.
          </p>
        </div>
        <div>
          <label className="label">Montag der Woche</label>
          <input type="date" className="input" value={weekStart} onChange={(e) => setWeekStart(e.target.value)} />
        </div>
        <button className="btn btn-primary" disabled={busy === 'rollout'}
          onClick={() => call('rollout', `/api/season-plans/${planId}/rollout`, 'POST', { weekStart })}>
          {busy === 'rollout' ? '…' : 'Ausrollen'}
        </button>
      </div>
    </div>
  )
}
