import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { playerTeamWhere, scopedTeamWhere, viaPlayerTeamWhere, scoutingTeamWhere } from '@/lib/team'
import {
  formatDate, topicLabel, statusLabel, daysUntil, rtpStageLabel, rtpStageClass,
  ATHLETIC_TESTS, availabilityReasonLabel, scoutingStatusLabel,
} from '@/lib/labels'
import { QuickConversationForm, type PlayerOption } from '@/components/QuickConversationForm'
import { InjuryDialog } from '@/components/InjuryDialog'
import { Disclosure } from '@/components/Disclosure'
import { ComplaintDialog } from '@/components/ComplaintDialog'
import { UpcomingBirthdays } from '@/components/UpcomingBirthdays'
import { CoachTodos } from '@/components/CoachTodos'
import { NotesThread } from '@/components/NotesThread'
import { PlayerInjuryAction } from '@/components/PlayerInjuryAction'
import { DashboardGrid } from '@/components/DashboardGrid'
import { getSession, canMedical, canEdit } from '@/lib/session'
import { getPerms } from '@/lib/permissions'
import { todayOverview } from '@/lib/surveyData'
import { WIDGETS, loadLayout } from '@/lib/dashboard'

export const dynamic = 'force-dynamic'

const OUT_STATUSES = ['INJURED', 'ILL', 'RETURNING', 'SUSPENDED'] as const
const DAY = 86_400_000

const statusPill: Record<string, string> = {
  INJURED: 'pill-danger',
  ILL: 'pill-warn',
  RETURNING: 'pill-warn',
  SUSPENDED: 'pill-danger',
}

function startOfToday() {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d
}

export default async function DashboardPage() {
  const session = getSession()
  const medical = canMedical(session)
  const editable = canEdit(session)
  const perms = await getPerms()
  const today = startOfToday()
  const in7 = new Date(today.getTime() + 8 * DAY)
  const teamWhere = playerTeamWhere()

  const [players, recent, injured, staff, units, games, avails, openTodos, convAgg, tests, reports, statusChanges, layout, survey] =
    await Promise.all([
      prisma.player.findMany({
        where: { status: { not: 'INACTIVE' }, ...teamWhere },
        orderBy: [{ lastName: 'asc' }],
        include: { team: true },
      }),
      prisma.conversation.findMany({
        where: viaPlayerTeamWhere(),
        orderBy: { date: 'desc' },
        take: 4,
        include: { player: { select: { id: true, firstName: true, lastName: true } } },
      }),
      prisma.player.findMany({
        where: { status: { in: OUT_STATUSES as any }, ...teamWhere },
        include: { team: true, absences: { where: { actualReturn: null }, orderBy: { startDate: 'desc' }, take: 1 } },
      }),
      prisma.user.findMany({
        where: { isActive: true, role: { in: ['ADMIN', 'COACH', 'PHYSIO'] } },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
      prisma.trainingUnit.findMany({
        where: { date: { gte: today, lt: in7 }, cancelled: false, ...scopedTeamWhere() },
        orderBy: { date: 'asc' },
        take: 10,
      }),
      prisma.lineup.findMany({
        where: { date: { gte: today, lt: in7 }, deletedAt: null, ...scopedTeamWhere() },
        orderBy: { date: 'asc' },
        take: 10,
      }),
      prisma.availability.findMany({
        where: {
          startDate: { lt: in7 },
          OR: [{ endDate: null, startDate: { gte: today } }, { endDate: { gte: today } }],
          player: { status: { not: 'INACTIVE' }, ...teamWhere },
        },
        orderBy: { startDate: 'asc' },
        include: { player: { select: { id: true, firstName: true, lastName: true } } },
      }),
      prisma.coachTodo.count({ where: { done: false } }),
      prisma.conversation.groupBy({
        by: ['playerId'],
        where: viaPlayerTeamWhere(),
        _max: { date: true },
      }),
      prisma.athleticTest.findMany({
        where: { testedAt: { gte: new Date(Date.now() - 400 * DAY) }, player: { status: { not: 'INACTIVE' }, ...teamWhere } },
        orderBy: { testedAt: 'desc' },
        select: { playerId: true, testType: true, value: true, testedAt: true, player: { select: { firstName: true, lastName: true } } },
      }),
      perms.SCOUTING.view
        ? prisma.scoutingReport.findMany({
            where: { target: scoutingTeamWhere() },
            orderBy: { date: 'desc' },
            take: 4,
            include: { target: { select: { id: true, firstName: true, lastName: true } } },
          })
        : Promise.resolve([]),
      perms.SCOUTING.view
        ? prisma.scoutingAudit.findMany({
            where: { field: 'status', target: scoutingTeamWhere() },
            orderBy: { changedAt: 'desc' },
            take: 4,
            include: { target: { select: { id: true, firstName: true, lastName: true } } },
          })
        : Promise.resolve([]),
      loadLayout(session),
      perms.FRAGEBOGEN.view ? todayOverview(teamWhere) : Promise.resolve(null),
    ])

  const options: PlayerOption[] = players.map((p) => ({ id: p.id, name: `${p.firstName} ${p.lastName}`, team: p.team.category }))

  // ---------- Heute-Leiste ----------
  const absentToday = new Set(
    avails
      .filter((a) => a.startDate <= new Date(today.getTime() + DAY - 1) && (!a.endDate || a.endDate >= today))
      .map((a) => a.playerId),
  )
  const out = players.filter((p) => ['INJURED', 'ILL', 'SUSPENDED'].includes(p.status) || absentToday.has(p.id))
  const limited = players.filter((p) => p.status === 'RETURNING' && !absentToday.has(p.id))
  const available = players.length - out.length - limited.length
  const nextEvents = [
    ...units.map((u) => ({ date: u.date, label: u.focus ? `Training · ${u.focus}` : 'Training', href: u.seasonPlanId ? `/training/${u.seasonPlanId}` : '/training' })),
    ...games.map((g) => ({ date: g.date, label: g.opponent ? `Spiel gegen ${g.opponent}` : 'Spiel', href: `/lineups/${g.id}` })),
  ].sort((a, b) => a.date.getTime() - b.date.getTime())
  const next = nextEvents[0]

  // ---------- Ausfälle ----------
  const outRows = injured
    .map((p) => {
      const open = p.absences[0]
      const ret = open?.expectedReturn ?? p.statusUntil ?? null
      return {
        id: p.id, name: `${p.firstName} ${p.lastName}`, team: p.team.category, status: p.status, ret,
        days: ret ? daysUntil(ret) : null, diag: open?.diagnosis ?? p.statusNote ?? null,
        rtpStage: open?.rtpStage ?? null, cleared: open?.trainingCleared ?? false,
      }
    })
    .sort((a, b) => {
      if (a.ret == null && b.ret == null) return 0
      if (a.ret == null) return 1
      if (b.ret == null) return -1
      return a.ret.getTime() - b.ret.getTime()
    })
  const retText = (ret: Date | null, days: number | null) => {
    if (!ret || days == null) return 'Rückkehr offen'
    if (days > 1) return `${formatDate(ret)} · noch ${days} Tage`
    if (days === 1) return `morgen (${formatDate(ret)})`
    if (days === 0) return 'heute geplant'
    return `überfällig seit ${formatDate(ret)}`
  }

  // ---------- Gespräche: wer lange keins hatte ----------
  const lastConv = new Map(convAgg.map((c) => [c.playerId, c._max.date]))
  const noTalk = players
    .filter((p) => {
      const d = lastConv.get(p.id)
      return !d || d.getTime() < Date.now() - 60 * DAY
    })
    .slice(0, 6)

  // ---------- Athletik: letzte vs. vorherige Messung ----------
  type Change = { playerId: string; name: string; label: string; pct: number; from: number; to: number; unit: string }
  const changes: Change[] = []
  const seen = new Map<string, { latest?: (typeof tests)[number]; prev?: (typeof tests)[number] }>()
  for (const t of tests) {
    const k = `${t.playerId}|${t.testType}`
    const e = seen.get(k) ?? {}
    if (!e.latest) e.latest = t
    else if (!e.prev) e.prev = t
    seen.set(k, e)
  }
  for (const [, e] of Array.from(seen)) {
    if (!e.latest || !e.prev || e.prev.value === 0) continue
    if (e.latest.testedAt.getTime() < Date.now() - 90 * DAY) continue
    const def = ATHLETIC_TESTS.find((d) => d.type === e.latest!.testType)
    if (!def) continue
    const raw = (e.latest.value - e.prev.value) / Math.abs(e.prev.value)
    const pct = (def.better === 'higher' ? raw : -raw) * 100
    changes.push({
      playerId: e.latest.playerId, name: `${e.latest.player.firstName} ${e.latest.player.lastName}`,
      label: def.label, pct, from: e.prev.value, to: e.latest.value, unit: def.unit,
    })
  }
  const best = changes.filter((c) => c.pct > 0).sort((a, b) => b.pct - a.pct).slice(0, 3)
  const worst = changes.filter((c) => c.pct < 0).sort((a, b) => a.pct - b.pct).slice(0, 3)

  const attention = players.filter((p) => p.needsAttention)

  // ---------- Bausteine ----------
  const nodes: Record<string, React.ReactNode> = {
    ausfaelle: (
      <div className="card">
        <div className="flex items-center justify-between mb-2">
          <h3 className="section-title mb-0">Ausfälle &amp; Rückkehr</h3>
          <span className="text-xs text-ink-secondary">{outRows.length} aktuell</span>
        </div>
        {outRows.length === 0 ? (
          <p className="text-sm text-ink-secondary">Aktuell keine Ausfälle.</p>
        ) : (
          <ul className="divide-y divide-border-tertiary">
            {outRows.map((r) => (
              <li key={r.id} className="py-2.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                <Link href={`/players/${r.id}?tab=gesundheit`} className="font-medium hover:text-accent-light min-w-[8rem]">{r.name}</Link>
                {medical ? (
                  <PlayerInjuryAction variant="badge" playerId={r.id} playerName={r.name} status={r.status}
                    badgeLabel={statusLabel(r.status)} badgeClass={statusPill[r.status] ?? ''} />
                ) : (
                  <span className={`pill ${statusPill[r.status] ?? ''}`}>{statusLabel(r.status)}</span>
                )}
                <span className={`text-sm ${r.days != null && r.days < 0 ? 'text-danger-text' : r.days === 0 ? 'text-warn-text font-medium' : 'text-ink-secondary'}`}>
                  {retText(r.ret, r.days)}
                </span>
                {r.rtpStage && <span className={`pill ${rtpStageClass(r.rtpStage)}`}>{rtpStageLabel(r.rtpStage)}</span>}
                {r.cleared && <span className="pill pill-success">Training frei</span>}
                {medical && r.diag && <span className="text-xs text-ink-tertiary w-full">{r.diag}</span>}
                {r.days != null && r.days <= 0 && medical && (
                  <span className="text-xs text-warn-text w-full">Rückkehrdatum erreicht: Status antippen, um zu bestätigen oder zu verlängern.</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    ),
    // null (Baustein ausgeblendet), solange keine Mannschaft Fragebögen nutzt
    befinden: survey ? (
      <div className="card">
        <div className="flex items-center justify-between mb-2">
          <h3 className="section-title mb-0">Befinden &amp; Belastung</h3>
          {survey.due > 0 && <span className="text-xs text-ink-secondary">{survey.answered} von {survey.due} ausgefüllt</span>}
        </div>
        {survey.flagged.length === 0 ? (
          <p className="text-sm text-ink-secondary">
            {survey.due === 0 ? 'Heute kein Fragebogen zum Befinden.' : 'Keine auffälligen Werte heute.'}
          </p>
        ) : (
          <ul className="space-y-2">
            {survey.flagged.map((e) => (
              <li key={e.id} className="text-sm">
                <Link href={`/players/${e.playerId}?tab=gesundheit`} className="font-medium hover:text-accent-light">
                  {e.player.firstName} {e.player.lastName}
                </Link>
                {e.hasPain && <span className="pill pill-danger ml-2">Schmerzen</span>}
                <div className="text-xs text-ink-secondary">
                  {[...e.alerts, medical ? [e.painRegion, e.painNote].filter(Boolean).join(': ') : ''].filter(Boolean).join(' · ')}
                </div>
              </li>
            ))}
          </ul>
        )}
        <Link href="/befinden" className="text-xs text-accent-light hover:underline mt-3 inline-block">Alle Antworten →</Link>
      </div>
    ) : null,
    woche: (
      <div className="card">
        <h3 className="section-title">Diese Woche</h3>
        {nextEvents.length === 0 && avails.length === 0 ? (
          <p className="text-sm text-ink-secondary">Keine Trainings, Spiele oder Abwesenheiten in den nächsten 7 Tagen eingetragen.</p>
        ) : (
          <ul className="space-y-2">
            {nextEvents.map((e, i) => (
              <li key={'e' + i} className="text-sm flex gap-3">
                <span className="text-xs text-ink-tertiary w-24 shrink-0 tabular-nums pt-0.5">
                  {e.date.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' })}
                </span>
                <Link href={e.href} className="font-medium hover:text-accent-light">{e.label}</Link>
              </li>
            ))}
            {avails.slice(0, 8).map((a) => (
              <li key={a.id} className="text-sm flex gap-3">
                <span className="text-xs text-ink-tertiary w-24 shrink-0 tabular-nums pt-0.5">
                  {a.startDate < today ? 'läuft' : a.startDate.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' })}
                </span>
                <span>
                  <Link href={`/players/${a.player.id}?tab=gesundheit`} className="hover:text-accent-light">{a.player.firstName} {a.player.lastName}</Link>
                  <span className="text-ink-secondary"> fehlt · {availabilityReasonLabel(a.reason)}{a.endDate ? ` bis ${formatDate(a.endDate)}` : ''}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    ),
    zuklaeren: (
      <div className="card">
        <h3 className="section-title">Zu klären</h3>
        {attention.length === 0 ? (
          <p className="text-sm text-ink-secondary">Nichts markiert. Im Kader mit der Fahne markieren.</p>
        ) : (
          <ul className="space-y-2">
            {attention.map((p) => (
              <li key={p.id} className="text-sm">
                <Link href={`/players/${p.id}`} className="font-medium hover:text-accent-light">{p.firstName} {p.lastName}</Link>
                <span className="text-ink-secondary"> · {p.attentionNote || 'ohne Notiz'}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    ),
    aufgaben: editable ? <CoachTodos staff={staff} /> : null,
    pinnwand: editable ? (
      <div className="card">
        <h3 className="section-title">Trainer-Pinnwand</h3>
        <NotesThread entityType="GENERAL" entityId="general" compact />
      </div>
    ) : null,
    gespraeche: perms.CONVERSATIONS.view ? (
      <div className="card">
        <Disclosure title="Gespräche" openLabel="+ Gespräch erfassen">
          <QuickConversationForm players={options} />
        </Disclosure>
        <div className="space-y-2.5">
          {recent.map((c) => (
            <div key={c.id} className="text-sm border-b border-border-tertiary last:border-0 pb-2 last:pb-0">
              <Link href={`/players/${c.player.id}?tab=gespraeche`} className="font-medium hover:text-accent-light">
                {c.player.firstName} {c.player.lastName}
              </Link>
              <span className="text-ink-secondary"> · {formatDate(c.date)} · {topicLabel(c.topic)}</span>
              {c.confidential ? (
                <div className="text-ink-tertiary italic">vertraulich, Inhalt im Profil</div>
              ) : (
                <div className="text-ink-secondary">{c.summary}</div>
              )}
            </div>
          ))}
          {recent.length === 0 && <p className="text-sm text-ink-secondary">Noch keine Gespräche erfasst.</p>}
        </div>
        {noTalk.length > 0 && (
          <div className="mt-3 rounded-lg bg-bg-secondary px-3 py-2 text-xs text-ink-secondary">
            <span className="font-medium text-ink-primary">Seit 60 Tagen kein Gespräch:</span>{' '}
            {noTalk.map((p, i) => (
              <span key={p.id}>
                {i > 0 && ', '}
                <Link href={`/players/${p.id}?tab=gespraeche&neu=gespraech`} className="hover:text-accent-light underline-offset-2 hover:underline">{p.firstName} {p.lastName}</Link>
              </span>
            ))}
          </div>
        )}
        <Link href="/conversations" className="text-xs text-accent-light hover:underline mt-3 inline-block">Alle Gespräche →</Link>
      </div>
    ) : null,
    athletik: (
      <div className="card">
        <h3 className="section-title">Athletik-Auffälligkeiten</h3>
        {best.length === 0 && worst.length === 0 ? (
          <p className="text-sm text-ink-secondary">Noch keine zwei Messungen derselben Tests in den letzten 90 Tagen.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 text-sm">
            {best.length > 0 && (
              <div>
                <div className="text-xs font-medium text-success-text mb-1">▲ Größte Verbesserungen</div>
                {best.map((c, i) => (
                  <div key={i} className="flex justify-between gap-2">
                    <Link href={`/players/${c.playerId}?tab=leistung`} className="hover:text-accent-light truncate">{c.name} · {c.label}</Link>
                    <span className="tabular-nums text-success-text shrink-0">+{c.pct.toFixed(1)} %</span>
                  </div>
                ))}
              </div>
            )}
            {worst.length > 0 && (
              <div>
                <div className="text-xs font-medium text-danger-text mb-1">▼ Verschlechterungen</div>
                {worst.map((c, i) => (
                  <div key={i} className="flex justify-between gap-2">
                    <Link href={`/players/${c.playerId}?tab=leistung`} className="hover:text-accent-light truncate">{c.name} · {c.label}</Link>
                    <span className="tabular-nums text-danger-text shrink-0">{c.pct.toFixed(1)} %</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    ),
    scouting: perms.SCOUTING.view ? (
      <div className="card">
        <h3 className="section-title">Scouting-Neuigkeiten</h3>
        {reports.length === 0 && statusChanges.length === 0 ? (
          <p className="text-sm text-ink-secondary">Noch keine Reports oder Statusänderungen.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {[
              ...reports.map((r) => ({ d: r.date, id: r.target.id, n: `${r.target.firstName} ${r.target.lastName}`, t: `Report · ${r.context} · ${r.rating.toFixed(1)}` })),
              ...statusChanges.map((a) => ({ d: a.changedAt, id: a.target.id, n: `${a.target.firstName} ${a.target.lastName}`, t: `Status → ${scoutingStatusLabel(a.newValue ?? '')}` })),
            ]
              .sort((a, b) => b.d.getTime() - a.d.getTime())
              .slice(0, 5)
              .map((x, i) => (
                <li key={i} className="flex gap-3">
                  <span className="text-xs text-ink-tertiary w-20 shrink-0 tabular-nums pt-0.5">{formatDate(x.d)}</span>
                  <span>
                    <Link href={`/scouting/${x.id}`} className="font-medium hover:text-accent-light">{x.n}</Link>
                    <span className="text-ink-secondary"> · {x.t}</span>
                  </span>
                </li>
              ))}
          </ul>
        )}
      </div>
    ) : null,
    geburtstage: <UpcomingBirthdays alwaysShow />,
  }

  const widgets = WIDGETS.map((w) => ({
    key: w.key, label: w.label, desc: w.desc, node: nodes[w.key] ?? null,
    wide: w.key === 'ausfaelle',
  }))

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-4">
        <div>
          <h1 className="page-title">Heute</h1>
          <p className="page-subtitle">
            {new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {medical && <InjuryDialog players={options} />}
          {editable && <ComplaintDialog players={options} />}
        </div>
      </div>

      {/* Heute-Leiste: Verfügbarkeit, nächster Termin, offene Aufgaben */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <Link href="/" className="stat-tile hover:border-border-strong transition">
          <div className="stat-label">Verfügbar</div>
          <div className="stat-value text-success-text">{available}</div>
          <div className="stat-sub">von {players.length} Spielerinnen</div>
        </Link>
        <Link href="/injuries" className="stat-tile hover:border-border-strong transition">
          <div className="stat-label">Eingeschränkt / fehlt</div>
          <div className="stat-value">
            <span className="text-warn-text">{limited.length}</span>
            <span className="text-ink-tertiary mx-1.5">/</span>
            <span className="text-danger-text">{out.length}</span>
          </div>
          <div className="stat-sub truncate">{out.slice(0, 3).map((p) => p.firstName).join(', ') || 'niemand fehlt'}</div>
        </Link>
        <Link href={next?.href ?? '/training'} className="stat-tile hover:border-border-strong transition">
          <div className="stat-label">Nächster Termin</div>
          <div className="stat-value text-lg md:text-xl">
            {next ? next.date.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' }) : '—'}
          </div>
          <div className="stat-sub truncate">{next?.label ?? 'nichts eingetragen'}</div>
        </Link>
        <div className="stat-tile">
          <div className="stat-label">Offene Aufgaben</div>
          <div className="stat-value">{openTodos}</div>
          <div className="stat-sub">{attention.length} Spielerinnen „zu klären“</div>
        </div>
      </div>

      <DashboardGrid widgets={widgets} layout={layout} />
    </div>
  )
}
