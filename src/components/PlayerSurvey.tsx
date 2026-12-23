'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { dayLabel, RPE_LABELS, WELLNESS_ITEMS, type Participation, type WellnessValues } from '@/lib/survey'
import { PlayerPush } from '@/components/PlayerPush'

type WellnessAnswer = WellnessValues & { sleepHours: number | null; hasPain: boolean }
export type SessionForm = {
  kind: 'unit' | 'game'
  id: string
  title: string
  when: string
  open: boolean
  opensAt: string | null
  askMinutes: boolean
  answer: {
    attended: boolean; rpe: number | null; quality: number | null; performance: number | null
    minutes: number | null; comment: string | null
  } | null
}
export type HistoryRow = { type: 'wellness' | 'session'; id: string; day: string; label: string; detail: string }

type Props = {
  token: string
  firstName: string
  team: string
  status: Participation
  minor: boolean
  consent: { title: string; text: string }[]
  wellness: { due: boolean; open: boolean; answer: WellnessAnswer | null }
  sessions: SessionForm[]
  history: HistoryRow[]
}

type Send = (body: Record<string, unknown>) => Promise<string | null>

export function PlayerSurvey(p: Props) {
  const router = useRouter()
  const send: Send = async (body) => {
    try {
      const r = await fetch(`/api/f/${p.token}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      })
      if (!r.ok) return (await r.json().catch(() => ({}))).error ?? 'Das hat nicht geklappt. Bitte versuch es noch einmal.'
      router.refresh()
      return null
    } catch {
      return 'Keine Verbindung. Bitte versuch es noch einmal.'
    }
  }

  // Geöffnete App: Zähler am Symbol löschen; nach längerer Pause neu laden (neuer Tag)
  useEffect(() => {
    const seen = () => {
      if (document.visibilityState !== 'visible') return
      ;(navigator as any).clearAppBadge?.().catch(() => {})
      router.refresh()
    }
    ;(navigator as any).clearAppBadge?.().catch(() => {})
    document.addEventListener('visibilitychange', seen)
    return () => document.removeEventListener('visibilitychange', seen)
  }, [router])

  const nothing = !p.wellness.due && p.sessions.length === 0

  return (
    <div className="max-w-md mx-auto space-y-4">
      <div>
        <h1 className="page-title">Hallo {p.firstName}</h1>
        <p className="page-subtitle">{p.team}</p>
      </div>

      {(p.status === 'WAITING' || p.status === 'DECLINED') && (
        <Consent points={p.consent} minor={p.minor} declined={p.status === 'DECLINED'} send={send} />
      )}
      {p.status === 'GUARDIAN' && (
        <div className="card">
          <h2 className="section-title">Es fehlt noch das Elternformular</h2>
          <p className="text-sm text-ink-secondary">
            Danke für deine Zustimmung. Weil du unter 18 bist, muss auch ein Elternteil unterschreiben. Das Formular
            bekommst du vom Trainerteam. Sobald es im Hub abgehakt ist, geht es hier los.
          </p>
        </div>
      )}

      {p.status === 'ACTIVE' && (
        <>
          {p.wellness.due && <WellnessCard {...p.wellness} send={send} />}
          {p.sessions.map((s) => <SessionCard key={s.id} s={s} send={send} />)}
          {nothing && (
            <div className="card text-center py-8">
              <div className="text-[15px] font-semibold">Heute ist nichts offen</div>
              <p className="text-sm text-ink-secondary mt-1">Sobald es etwas auszufüllen gibt, steht es hier.</p>
            </div>
          )}
          <PlayerPush send={send} />
        </>
      )}

      {p.history.length > 0 && <History rows={p.history} send={send} />}
      {(p.status === 'ACTIVE' || p.status === 'GUARDIAN') && <Privacy points={p.consent} send={send} hasAnswers={p.history.length > 0} />}
    </div>
  )
}

function useSend(send: Send) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function run(body: Record<string, unknown>) {
    setBusy(true)
    setError(null)
    const e = await send(body)
    setBusy(false)
    setError(e)
    return !e
  }
  return { busy, error, run, setError }
}

const ErrorLine = ({ text }: { text: string | null }) =>
  text ? <p role="alert" className="text-sm text-danger-text">{text}</p> : null

function Points({ points }: { points: Props['consent'] }) {
  return (
    <dl className="space-y-2.5 text-sm">
      {points.map((x) => (
        <div key={x.title}>
          <dt className="font-medium">{x.title}</dt>
          <dd className="text-ink-secondary">{x.text}</dd>
        </div>
      ))}
    </dl>
  )
}

function Consent({ points, minor, declined, send }: { points: Props['consent']; minor: boolean; declined: boolean; send: Send }) {
  const { busy, error, run } = useSend(send)
  const [open, setOpen] = useState(!declined)
  if (!open) {
    return (
      <div className="card">
        <h2 className="section-title">Du nimmst nicht teil</h2>
        <p className="text-sm text-ink-secondary mb-3">Es sind keine Antworten von dir gespeichert. Du kannst deine Meinung jederzeit ändern.</p>
        <button type="button" className="btn" onClick={() => setOpen(true)}>Doch mitmachen</button>
      </div>
    )
  }
  return (
    <div className="card space-y-4">
      <div>
        <h2 className="section-title mb-1">Bevor es losgeht</h2>
        <p className="text-sm text-ink-secondary">
          Mit kurzen Fragebögen sieht dein Trainerteam, wie es dir geht und wie anstrengend das Training war. Dafür
          brauchen wir deine Einwilligung.
        </p>
      </div>
      <Points points={points} />
      {minor && (
        <p className="text-sm rounded-lg bg-bg-secondary px-3 py-2">
          Du bist unter 18. Zusätzlich muss ein Elternteil ein Formular unterschreiben, das du vom Trainerteam bekommst.
        </p>
      )}
      <ErrorLine text={error} />
      <div className="space-y-2">
        <button type="button" className="btn btn-primary w-full h-11" disabled={busy} onClick={() => run({ action: 'consent', accept: true })}>
          Ich willige ein und mache mit
        </button>
        <button type="button" className="btn w-full h-11" disabled={busy}
          onClick={async () => { if (await run({ action: 'consent', accept: false })) setOpen(false) }}>
          Ich möchte nicht teilnehmen
        </button>
      </div>
    </div>
  )
}

function Scale({ label, value, onChange, low, high, name }: {
  label: string; value: number | null; onChange: (n: number) => void; low: string; high: string; name: string
}) {
  return (
    <fieldset>
      <legend className="text-sm font-medium mb-2">{label}</legend>
      <div className="grid grid-cols-5 gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <ScaleButton key={n} n={n} name={name} on={value === n} onClick={() => onChange(n)}
            title={n === 1 ? low : n === 5 ? high : undefined} />
        ))}
      </div>
      <div className="flex justify-between text-[11px] text-ink-tertiary mt-1"><span>{low}</span><span>{high}</span></div>
    </fieldset>
  )
}

function ScaleButton({ n, on, onClick, name, title }: { n: number; on: boolean; onClick: () => void; name: string; title?: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`${name}: ${n}${title ? `, ${title}` : ''}`}
      onClick={onClick}
      className={`h-11 rounded-lg border text-sm font-medium tabular-nums transition ${
        on ? 'bg-accent border-accent text-white' : 'border-border-tertiary bg-bg-input hover:border-border-strong'
      }`}
    >
      {n}
    </button>
  )
}

function Done({ title, note, onEdit }: { title: string; note: string; onEdit?: () => void }) {
  return (
    <div className="card flex items-center gap-3">
      <span className="w-8 h-8 shrink-0 rounded-full bg-success-bg text-success-text flex items-center justify-center" aria-hidden="true">✓</span>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium">{title}</div>
        <div className="text-xs text-ink-secondary">{note}</div>
      </div>
      {onEdit && <button type="button" className="btn text-xs" onClick={onEdit}>Ändern</button>}
    </div>
  )
}

function Closed({ title, note }: { title: string; note: string }) {
  return (
    <div className="card">
      <div className="text-sm font-medium">{title}</div>
      <div className="text-xs text-ink-secondary mt-0.5">{note}</div>
    </div>
  )
}

function WellnessCard({ open, answer, send }: Props['wellness'] & { send: Send }) {
  const { busy, error, run, setError } = useSend(send)
  const [edit, setEdit] = useState(!answer)
  const [v, setV] = useState<Partial<WellnessValues>>(answer ?? {})
  const [hours, setHours] = useState(answer?.sleepHours != null ? String(answer.sleepHours).replace('.', ',') : '')
  const [pain, setPain] = useState<'none' | 'keep' | 'new'>(answer?.hasPain ? 'keep' : 'none')
  const [region, setRegion] = useState('')
  const [note, setNote] = useState('')

  if (answer && !edit) {
    return <Done title="Befinden ausgefüllt" note={open ? 'Danke! Bis 18 Uhr kannst du es noch ändern.' : 'Danke!'} onEdit={open ? () => setEdit(true) : undefined} />
  }
  if (!open) return <Closed title="Wie geht es dir heute?" note="Der Fragebogen war bis 18 Uhr offen." />

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (WELLNESS_ITEMS.some((i) => v[i.key] == null)) return setError('Bitte alle fünf Fragen beantworten.')
    const h = hours.trim() ? Number(hours.replace(',', '.')) : null
    if (h != null && !(h >= 0 && h <= 16)) return setError('Bitte die Schlafstunden als Zahl angeben, z. B. 7,5.')
    const done = await run({
      action: 'wellness', ...Object.fromEntries(WELLNESS_ITEMS.map((i) => [i.key, v[i.key]])), sleepHours: h,
      pain: pain === 'none' ? null : pain === 'keep' ? 'keep' : { region, note },
    })
    if (done) {
      setEdit(false)
      if (pain === 'new') setPain('keep')
      setRegion('')
      setNote('')
    }
  }

  return (
    <form onSubmit={submit} className="card space-y-5">
      <h2 className="section-title mb-0">Wie geht es dir heute?</h2>
      {WELLNESS_ITEMS.map((i) => (
        <Scale key={i.key} name={i.label} label={i.question} low={i.low} high={i.high} value={v[i.key] ?? null}
          onChange={(n) => setV({ ...v, [i.key]: n })} />
      ))}
      <label className="block">
        <span className="block text-sm font-medium">Wie viele Stunden hast du geschlafen? <Optional /></span>
        <input className="input mt-2 max-w-[8rem]" inputMode="decimal" placeholder="z. B. 7,5" value={hours} onChange={(e) => setHours(e.target.value)} />
      </label>
      <fieldset>
        <legend className="text-sm font-medium mb-2">Hast du Schmerzen? <Optional /></legend>
        <div className="flex flex-wrap gap-2">
          <Chip on={pain === 'none'} onClick={() => setPain('none')}>Nein</Chip>
          {answer?.hasPain && <Chip on={pain === 'keep'} onClick={() => setPain('keep')}>Wie angegeben</Chip>}
          <Chip on={pain === 'new'} onClick={() => setPain('new')}>{answer?.hasPain ? 'Neu angeben' : 'Ja'}</Chip>
        </div>
        {pain === 'new' && (
          <div className="mt-3 space-y-2">
            <input className="input" maxLength={80} placeholder="Wo? z. B. linkes Knie" aria-label="Wo hast du Schmerzen?" value={region} onChange={(e) => setRegion(e.target.value)} />
            <textarea className="textarea" rows={2} maxLength={500} placeholder="Was ist passiert? Seit wann?" aria-label="Beschreibung" value={note} onChange={(e) => setNote(e.target.value)} />
            <p className="text-[11px] text-ink-tertiary">Diese Einzelheiten sehen nur Physio und Admins. Dein Trainerteam sieht nur, dass du Schmerzen hast.</p>
          </div>
        )}
      </fieldset>
      <ErrorLine text={error} />
      <button type="submit" className="btn btn-primary w-full h-11" disabled={busy}>{busy ? 'Wird gespeichert …' : 'Absenden'}</button>
    </form>
  )
}

const Optional = () => <span className="font-normal text-ink-tertiary">(freiwillig)</span>

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" className="chip-toggle !text-sm !px-4 !py-2" aria-pressed={on} onClick={onClick}>{children}</button>
}

function SessionCard({ s, send }: { s: SessionForm; send: Send }) {
  const { busy, error, run, setError } = useSend(send)
  const a = s.answer
  const [edit, setEdit] = useState(!a)
  const [rpe, setRpe] = useState(a?.rpe ?? null)
  const [quality, setQuality] = useState(a?.quality ?? null)
  const [performance, setPerformance] = useState(a?.performance ?? null)
  const [minutes, setMinutes] = useState(a?.minutes != null ? String(a.minutes) : '')
  const [comment, setComment] = useState(a?.comment ?? '')
  const game = s.kind === 'game'

  if (a && !edit) {
    return <Done title={s.title} note={a.attended ? 'Danke für deine Rückmeldung!' : 'Du warst nicht dabei.'} onEdit={s.open ? () => setEdit(true) : undefined} />
  }
  if (!s.open) return <Closed title={s.title} note={`Der Fragebogen öffnet um ${s.opensAt} Uhr.`} />

  const base = { action: 'session', kind: s.kind, id: s.id }
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (rpe == null || quality == null || performance == null) return setError('Bitte alle drei Fragen beantworten.')
    const m = minutes.trim() ? Number(minutes) : null
    if (m != null && !(Number.isInteger(m) && m >= 0 && m <= 300)) return setError('Bitte die Minuten als ganze Zahl angeben.')
    if (await run({ ...base, attended: true, rpe, quality, performance, minutes: m, comment })) setEdit(false)
  }

  return (
    <form onSubmit={submit} className="card space-y-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="section-title mb-0">{s.title}</h2>
          <p className="text-xs text-ink-secondary">{s.when}</p>
        </div>
        <button type="button" className="btn text-xs" disabled={busy}
          onClick={async () => { if (await run({ ...base, attended: false, rpe: null, quality: null, performance: null, minutes: null, comment: null })) setEdit(false) }}>
          Ich war nicht dabei
        </button>
      </div>
      <fieldset>
        <legend className="text-sm font-medium mb-2">Wie anstrengend war {game ? 'das Spiel' : 'das Training'} insgesamt?</legend>
        <div className="grid grid-cols-6 gap-1.5">
          {RPE_LABELS.map((l, n) => <ScaleButton key={n} n={n} name="Anstrengung" title={l} on={rpe === n} onClick={() => setRpe(n)} />)}
        </div>
        <div className="text-xs text-ink-secondary mt-1.5" aria-live="polite">
          {rpe == null ? '0 = gar nicht anstrengend, 10 = maximal' : `${rpe} = ${RPE_LABELS[rpe]}`}
        </div>
      </fieldset>
      <Scale name="Qualität" label={game ? 'Wie gut war das Spiel der Mannschaft?' : 'Wie gut war das Training?'} low="schlecht" high="sehr gut" value={quality} onChange={setQuality} />
      <Scale name="Eigene Leistung" label="Wie zufrieden bist du mit deiner Leistung?" low="gar nicht" high="sehr" value={performance} onChange={setPerformance} />
      {s.askMinutes && (
        <label className="block">
          <span className="block text-sm font-medium">{game ? 'Wie viele Minuten hast du gespielt?' : 'Wie viele Minuten habt ihr trainiert?'} <Optional /></span>
          <input className="input mt-2 max-w-[8rem]" inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
        </label>
      )}
      <label className="block">
        <span className="block text-sm font-medium">Möchtest du noch etwas sagen? <Optional /></span>
        <textarea className="textarea mt-2" rows={2} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} />
      </label>
      <ErrorLine text={error} />
      <button type="submit" className="btn btn-primary w-full h-11" disabled={busy}>{busy ? 'Wird gespeichert …' : 'Absenden'}</button>
    </form>
  )
}

function History({ rows, send }: { rows: HistoryRow[]; send: Send }) {
  const { busy, error, run } = useSend(send)
  const [n, setN] = useState(5)
  const [ask, setAsk] = useState<string | null>(null)
  return (
    <div className="card">
      <h2 className="section-title">Meine Antworten</h2>
      <ErrorLine text={error} />
      <ul className="divide-y divide-border-tertiary">
        {rows.slice(0, n).map((r) => (
          <li key={r.id} className="py-2.5 flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium">{r.label} <span className="font-normal text-ink-tertiary">· {dayLabel(r.day)}</span></div>
              <div className="text-xs text-ink-secondary break-words">{r.detail}</div>
            </div>
            {ask === r.id ? (
              <button type="button" className="btn btn-danger text-xs" disabled={busy}
                onClick={async () => { await run({ action: 'delete', type: r.type, id: r.id }); setAsk(null) }}>
                Wirklich löschen
              </button>
            ) : (
              <button type="button" className="btn btn-ghost text-xs" onClick={() => setAsk(r.id)}>Löschen</button>
            )}
          </li>
        ))}
      </ul>
      {rows.length > n && <button type="button" className="btn text-xs mt-2" onClick={() => setN(n + 20)}>Mehr anzeigen</button>}
    </div>
  )
}

function Privacy({ points, send, hasAnswers }: { points: Props['consent']; send: Send; hasAnswers: boolean }) {
  const { busy, error, run } = useSend(send)
  const [ask, setAsk] = useState<'deleteAll' | 'withdraw' | null>(null)
  return (
    <details className="card">
      <summary className="cursor-pointer text-sm font-medium">Datenschutz: wer mitliest und wie du löschst</summary>
      <div className="mt-3 space-y-4">
        <Points points={points} />
        <ErrorLine text={error} />
        {ask ? (
          <div className="rounded-lg border border-danger/40 p-3 space-y-2">
            <p className="text-sm">
              {ask === 'deleteAll'
                ? 'Alle deine bisherigen Antworten werden gelöscht. Das lässt sich nicht rückgängig machen. Du nimmst weiter teil.'
                : 'Deine Einwilligung wird widerrufen und alle deine Antworten werden gelöscht. Das lässt sich nicht rückgängig machen.'}
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-danger" disabled={busy} onClick={async () => { if (await run({ action: ask })) setAsk(null) }}>
                {ask === 'deleteAll' ? 'Alle Antworten löschen' : 'Widerrufen und löschen'}
              </button>
              <button type="button" className="btn" onClick={() => setAsk(null)}>Abbrechen</button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {hasAnswers && <button type="button" className="btn text-xs" onClick={() => setAsk('deleteAll')}>Alle Antworten löschen</button>}
            <button type="button" className="btn text-xs" onClick={() => setAsk('withdraw')}>Nicht mehr teilnehmen</button>
          </div>
        )}
      </div>
    </details>
  )
}
