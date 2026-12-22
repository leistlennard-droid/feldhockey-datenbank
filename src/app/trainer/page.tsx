import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { coachRoleLabel, COACH_ROLE_VALUES, coachTalkKindLabel, formatDate, teamLabel } from '@/lib/labels'
import { getSelectedTeamId, getTeams, staffWhere } from '@/lib/team'
import { getPerms } from '@/lib/permissions'
import { getSession, isAdmin } from '@/lib/session'
import { todayBerlin } from '@/lib/coach'
import { NoAccess } from '@/components/NoAccess'
import { EmptyState } from '@/components/EmptyState'
import { NewScoutingTargetForm } from '@/components/NewScoutingTargetForm'
import { CoachAgreements } from '@/components/CoachAgreements'
import { ScoutingOverview } from '@/components/ScoutingOverview'

export const dynamic = 'force-dynamic'

const isoDay = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null)

const TABS = [
  ['team', 'Trainerteam'],
  ['kandidaten', 'Kandidaten'],
  ['vereinbarungen', 'Vereinbarungen'],
] as const

export default async function TrainerPage({ searchParams }: { searchParams: { tab?: string } }) {
  const perms = await getPerms()
  const teams = (await getTeams()).filter((t) => !t.archived)
  const staffTeams = teams.filter((t) => t.kind === 'STAFF')
  const admin = isAdmin(getSession())
  if (!perms.SCOUTING.view || (staffTeams.length === 0 && !admin)) return <NoAccess area="Trainer" />

  if (staffTeams.length === 0) {
    return (
      <div>
        <h1 className="page-title mb-4">Trainer</h1>
        <EmptyState
          title="Trainer-Bereich einrichten"
          text="Lege unter Mannschaften einmal „Trainer-Bereich“ an. Danach verwaltest du hier Trainerteam, Kandidaten, Gespräche und Vereinbarungen."
          action={{ href: '/teams', label: 'Zu den Mannschaften' }}
        />
      </div>
    )
  }

  const tab = TABS.find(([k]) => k === searchParams.tab)?.[0] ?? 'team'
  const selected = staffTeams.find((t) => t.id === getSelectedTeamId()) ?? null
  const scope = staffWhere(selected?.id)
  const today = todayBerlin()
  const [openCount, overdueCount] = await Promise.all([
    prisma.coachAgreement.count({ where: { status: 'OPEN', target: scope } }),
    prisma.coachAgreement.count({ where: { status: 'OPEN', dueDate: { lt: new Date(today) }, target: scope } }),
  ])

  return (
    <div>
      <h1 className="page-title mb-1">
        Trainer
        {selected && <span className="text-ink-secondary font-normal"> · {teamLabel(selected)}</span>}
      </h1>
      <p className="page-subtitle mb-4">Nur für Admins und ausdrücklich zugewiesene Personen sichtbar.</p>

      <div className="inline-flex max-w-full overflow-x-auto rounded-lg border border-border-tertiary p-0.5 mb-4 text-sm">
        {TABS.map(([k, label]) => (
          <Link
            key={k}
            href={k === 'team' ? '/trainer' : `/trainer?tab=${k}`}
            aria-current={tab === k ? 'page' : undefined}
            className={`px-3 py-1 rounded-md whitespace-nowrap ${tab === k ? 'bg-bg-secondary font-medium text-ink-primary' : 'text-ink-secondary'}`}
          >
            {label}
            {k === 'vereinbarungen' && openCount > 0 && (
              <span className={`ml-1.5 pill text-[10px] ${overdueCount > 0 ? 'pill-danger' : ''}`}>{openCount}</span>
            )}
          </Link>
        ))}
      </div>

      {tab === 'team' && <TeamTab />}
      {tab === 'kandidaten' && <ScoutingOverview staff />}
      {tab === 'vereinbarungen' && <AgreementsTab />}
    </div>
  )

  async function TeamTab() {
    const coaches = await prisma.scoutingTarget.findMany({
      where: { AND: [scope, { inClub: true }] },
      orderBy: { lastName: 'asc' },
      include: {
        coachTalks: { orderBy: { date: 'desc' }, take: 1, select: { date: true, kind: true } },
        coachAgreements: { where: { status: 'OPEN' }, select: { dueDate: true } },
      },
    })
    const rank = (r: string | null) => {
      const i = COACH_ROLE_VALUES.findIndex((v) => v === r)
      return i < 0 ? 99 : i
    }
    coaches.sort((a, b) => rank(a.coachRole) - rank(b.coachRole))
    return (
      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="section-title mb-0">Trainerteam</h2>
          {perms.SCOUTING.edit && (
            <NewScoutingTargetForm
              teams={staffTeams.map((t) => ({ id: t.id, label: teamLabel(t, { withName: true }) }))}
              defaultTeamId={selected?.id}
              staff
              inClub
              clubName={(selected ?? staffTeams[0]).name}
              squads={Array.from(new Set(teams.filter((t) => t.kind === 'PLAYERS').map((t) => t.category)))}
            />
          )}
        </div>
        {coaches.length === 0 ? (
          <p className="text-sm text-ink-secondary">
            Noch niemand im Trainerteam. Lege die Trainer deines Vereins an oder übernimm Kandidaten aus ihrem Profil.
          </p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {coaches.map((c) => {
              const last = c.coachTalks[0]
              const overdue = c.coachAgreements.filter((a) => a.dueDate && isoDay(a.dueDate)! < today).length
              return (
                <Link key={c.id} href={`/trainer/${c.id}`} className="rounded-xl border border-border-tertiary p-3 hover:bg-bg-secondary/50 transition-colors">
                  <div className="font-medium">{c.firstName} {c.lastName}</div>
                  <div className="text-xs text-ink-secondary">
                    {[coachRoleLabel(c.coachRole), c.targetTeam, c.license].filter(Boolean).join(' · ')}
                  </div>
                  <div className="text-xs text-ink-secondary mt-2">
                    {last ? `Letztes Gespräch: ${formatDate(last.date)} (${coachTalkKindLabel(last.kind)})` : 'Noch kein Gespräch'}
                  </div>
                  {c.coachAgreements.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      <span className="pill">{c.coachAgreements.length} offen</span>
                      {overdue > 0 && <span className="pill pill-danger">{overdue} überfällig</span>}
                    </div>
                  )}
                </Link>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  async function AgreementsTab() {
    const include = { target: { select: { id: true, firstName: true, lastName: true } } }
    const [open, closed] = await Promise.all([
      prisma.coachAgreement.findMany({
        where: { target: scope, status: 'OPEN' },
        orderBy: [{ dueDate: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
        include,
      }),
      prisma.coachAgreement.findMany({
        where: { target: scope, status: { not: 'OPEN' } },
        orderBy: { closedAt: 'desc' },
        take: 50,
        include,
      }),
    ])
    return (
      <div className="card">
        <CoachAgreements
          today={today}
          editable={perms.SCOUTING.edit}
          rows={[...open, ...closed].map((a) => ({
            id: a.id,
            text: a.text,
            owner: a.owner,
            dueDate: isoDay(a.dueDate),
            status: a.status,
            closedAt: isoDay(a.closedAt),
            person: { id: a.target.id, name: `${a.target.firstName} ${a.target.lastName}` },
          }))}
        />
      </div>
    )
  }
}
