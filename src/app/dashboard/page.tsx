import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { playerTeamWhere, viaPlayerTeamWhere } from '@/lib/team'
import { formatDate, topicLabel, statusLabel, daysUntil, rtpStageLabel, rtpStageClass } from '@/lib/labels'
import { QuickConversationForm, type PlayerOption } from '@/components/QuickConversationForm'
import { InjuryDialog } from '@/components/InjuryDialog'
import { Disclosure } from '@/components/Disclosure'
import { ComplaintDialog } from '@/components/ComplaintDialog'
import { UpcomingBirthdays } from '@/components/UpcomingBirthdays'
import { CoachTodos } from '@/components/CoachTodos'
import { NotesThread } from '@/components/NotesThread'
import { getSession, canMedical, canEdit } from '@/lib/session'

export const dynamic = 'force-dynamic'

const OUT_STATUSES = ['INJURED', 'ILL', 'RETURNING', 'SUSPENDED'] as const

const statusPill: Record<string, string> = {
  INJURED: 'pill-danger',
  ILL: 'pill-warn',
  RETURNING: 'pill-warn',
  SUSPENDED: 'pill-danger',
}

export default async function DashboardPage() {
  const [players, recent, injured, staff] = await Promise.all([
    prisma.player.findMany({
      where: { status: { not: 'INACTIVE' }, ...playerTeamWhere() },
      orderBy: [{ lastName: 'asc' }],
      include: { team: true },
    }),
    prisma.conversation.findMany({
      where: viaPlayerTeamWhere(),
      orderBy: { date: 'desc' },
      take: 5,
      include: { player: { select: { id: true, firstName: true, lastName: true } } },
    }),
    prisma.player.findMany({
      where: { status: { in: OUT_STATUSES as any }, ...playerTeamWhere() },
      include: {
        team: true,
        absences: { where: { actualReturn: null }, orderBy: { startDate: 'desc' }, take: 1 },
      },
    }),
    prisma.user.findMany({
      where: { isActive: true, role: { in: ['ADMIN', 'COACH', 'PHYSIO'] } },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    }),
  ])

  const options: PlayerOption[] = players.map((p) => ({
    id: p.id,
    name: `${p.firstName} ${p.lastName}`,
    team: p.team.category,
  }))

  // Effektives Rückkehrdatum: offene Absence bevorzugt, sonst Player.statusUntil
  const outRows = injured
    .map((p) => {
      const open = p.absences[0]
      const ret = open?.expectedReturn ?? p.statusUntil ?? null
      const diag = open?.diagnosis ?? p.statusNote ?? null
      return {
        id: p.id,
        name: `${p.firstName} ${p.lastName}`,
        team: p.team.category,
        status: p.status,
        ret,
        days: ret ? daysUntil(ret) : null,
        diag,
        rtpStage: open?.rtpStage ?? null,
        cleared: open?.trainingCleared ?? false,
        restrictions: open?.restrictions ?? null,
      }
    })
    .sort((a, b) => {
      if (a.ret == null && b.ret == null) return 0
      if (a.ret == null) return 1
      if (b.ret == null) return -1
      return new Date(a.ret).getTime() - new Date(b.ret).getTime()
    })

  function retText(ret: Date | null, days: number | null) {
    if (!ret || days == null) return 'Rückkehr offen'
    if (days > 1) return `${formatDate(ret)} · noch ${days} Tage`
    if (days === 1) return `${formatDate(ret)} · noch 1 Tag`
    if (days === 0) return `heute geplant (${formatDate(ret)})`
    return `überfällig seit ${formatDate(ret)} (${-days} Tage)`
  }

  const session = getSession()
  const medical = canMedical(session)
  const editable = canEdit(session)

  return (
    <div>
      <h1 className="page-title mb-1">Dashboard</h1>
      <p className="page-subtitle mb-5">Was heute wichtig ist.</p>

      <div className="mb-4 flex flex-wrap gap-2">
        <InjuryDialog players={options} />
        {editable && <ComplaintDialog players={options} />}
      </div>

      <UpcomingBirthdays />

      <div className="card mb-4">
        <div className="flex items-center justify-between mb-2">
          <h3 className="section-title mb-0">Verletzte &amp; Ausfälle</h3>
          <span className="text-xs text-ink-secondary">{outRows.length} aktuell ausgefallen</span>
        </div>
        {outRows.length === 0 ? (
          <p className="text-sm text-ink-secondary">Aktuell keine Ausfälle. 💪</p>
        ) : (
          <div className="overflow-x-auto -mx-4 px-4">
          <table className="table-list md:min-w-[720px]">
            <thead>
              <tr><th>Spielerin</th><th className="hidden md:table-cell">Team</th><th>Status</th><th>Rückkehr</th><th className="hidden md:table-cell">Reha / Freigabe</th>{medical && <th className="hidden md:table-cell">Diagnose</th>}</tr>
            </thead>
            <tbody>
              {outRows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <Link href={`/players/${r.id}`} className="font-medium hover:text-accent">
                      {r.name}
                    </Link>
                  </td>
                  <td className="hidden md:table-cell text-ink-secondary">{r.team}</td>
                  <td><span className={`pill ${statusPill[r.status] ?? ''}`}>{statusLabel(r.status)}</span></td>
                  <td className={r.days != null && r.days < 0 ? 'text-danger' : ''}>
                    {retText(r.ret, r.days)}
                  </td>
                  <td className="hidden md:table-cell text-xs">
                    <span className={`pill ${rtpStageClass(r.rtpStage)}`}>{rtpStageLabel(r.rtpStage)}</span>
                    {r.cleared && <span className="pill pill-success ml-1">frei</span>}
                    {r.restrictions && <div className="text-ink-secondary mt-0.5">{r.restrictions}</div>}
                  </td>
                  {medical && <td className="hidden md:table-cell text-ink-secondary">{r.diag ?? '—'}</td>}
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        )}
      </div>

      {editable && (
        <div className="grid md:grid-cols-2 gap-4 mb-4">
          <CoachTodos staff={staff} />
          <div className="card">
            <h3 className="section-title">Trainer-Pinnwand</h3>
            <p className="text-xs text-ink-tertiary mb-2">„@Name“ benachrichtigt gezielt.</p>
            <NotesThread entityType="GENERAL" entityId="general" compact />
          </div>
        </div>
      )}

      <div className="card mb-4">
          <Disclosure title="Gespräche" openLabel="+ Gespräch erfassen">
            <QuickConversationForm players={options} />
          </Disclosure>
          <div className="text-xs font-medium text-ink-tertiary uppercase tracking-wide mb-2">Zuletzt erfasst</div>
          <div className="space-y-2.5">
            {recent.map((c) => (
              <div key={c.id} className="text-sm border-b border-border-tertiary last:border-0 pb-2 last:pb-0">
                <Link href={`/players/${c.player.id}`} className="font-medium hover:text-accent">
                  {c.player.firstName} {c.player.lastName}
                </Link>
                <span className="text-ink-secondary"> · {formatDate(c.date)} · {topicLabel(c.topic)}</span>
                <div className="text-ink-secondary">{c.summary}</div>
              </div>
            ))}
            {recent.length === 0 && (
              <p className="text-sm text-ink-secondary">Noch keine Gespräche erfasst.</p>
            )}
          </div>
          <Link href="/conversations" className="text-xs text-accent hover:underline mt-3 inline-block">
            Alle Gespräche →
          </Link>
      </div>
    </div>
  )
}
