import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { calculateAge, teamLabel } from '@/lib/labels'
import { playerTeamIds } from '@/lib/playerTeams'
import { isAdultCategory } from '@/lib/season'
import { playerTeamWhere, getSelectedTeamId, getTeams } from '@/lib/team'
import { KaderTable, type KaderRow } from '@/components/KaderTable'
import { UpcomingBirthdays } from '@/components/UpcomingBirthdays'
import { getPerms } from '@/lib/permissions'
import { loadCornerJobs, toRoleViews } from '@/lib/corner'
import { EmptyState } from '@/components/EmptyState'
import { NoAccess } from '@/components/NoAccess'
import { getSession, canMedical } from '@/lib/session'

export const dynamic = 'force-dynamic'

export default async function Home({
  searchParams,
}: {
  searchParams: { sub?: string; tg?: string }
}) {
  const perms = await getPerms()
  if (!perms.KADER.view) return <NoAccess area="Kader" />
  const allTeams = await getTeams()
  if (allTeams.find((t) => t.id === getSelectedTeamId())?.kind === 'STAFF') {
    return (
      <EmptyState
        title="Diese Mannschaft hat keinen Kader"
        text="Trainerteam und Kandidaten findest du im Trainer-Bereich."
        action={{ href: '/trainer', label: 'Zum Trainer-Bereich' }}
      />
    )
  }
  const filterSub = typeof searchParams.sub === 'string' ? searchParams.sub : ''
  const filterTg = typeof searchParams.tg === 'string' ? searchParams.tg : ''
  const players = await prisma.player.findMany({
    where: playerTeamWhere(),
    orderBy: [{ position: 'asc' }, { lastName: 'asc' }],
    select: {
      id: true,
      firstName: true,
      lastName: true,
      position: true,
      subTeam: true,
      trainingGroup: true,
      jerseyNumber: true,
      isCaptain: true,
      teamId: true,
      extraTeamIds: true,
      status: true,
      statusUntil: true,
      birthDate: true,
      cornerRoles: { select: { jobId: true, rank: true, job: { select: { side: true, name: true, order: true } } } },
      needsAttention: true,
      attentionNote: true,
      // nur die letzte bewertete Einheit statt aller Spiele
      gameStats: {
        where: { coachRating: { not: null } },
        orderBy: { date: 'desc' },
        take: 1,
        select: { coachRating: true },
      },
      // geplante Abwesenheiten, die heute oder künftig relevant sind
      availabilities: {
        where: { OR: [{ endDate: { gte: new Date(new Date().toDateString()) } }, { endDate: null, startDate: { gte: new Date(new Date().toDateString()) } }] },
        orderBy: { startDate: 'asc' },
        select: { reason: true, startDate: true, endDate: true },
      },
    },
  })

  const selectedTeamId = getSelectedTeamId()
  const multiIds = players.flatMap((p) => (p.extraTeamIds.length ? playerTeamIds(p) : []))
  const teamNames = new Map(
    multiIds.length
      ? (await prisma.team.findMany({ where: { id: { in: multiIds } }, select: { id: true, category: true } })).map((t) => [t.id, t.category])
      : [],
  )
  // Statistiken zählen nur aktive Spielerinnen (archivierte ausblenden)
  const activePlayers = players.filter((p) => p.status !== 'INACTIVE')
  const totalPlayers = activePlayers.length
  const available = activePlayers.filter((p) => p.status === 'AVAILABLE').length
  const goalkeepers = activePlayers.filter((p) => p.position === 'GK').length
  const avgAge =
    activePlayers.length > 0
      ? (
          activePlayers.reduce((s, p) => s + calculateAge(p.birthDate), 0) /
          activePlayers.length
        ).toFixed(1)
      : '0'

  // Verteilung nach Unterteam / Trainingsgruppe (nur aktive)
  const subCounts: Record<string, number> = {}
  const tgCounts: Record<string, number> = {}
  for (const p of activePlayers) {
    if (p.subTeam) subCounts[p.subTeam] = (subCounts[p.subTeam] ?? 0) + 1
    if (p.trainingGroup) tgCounts[p.trainingGroup] = (tgCounts[p.trainingGroup] ?? 0) + 1
  }
  const subEntries = Object.entries(subCounts).sort((a, b) => a[0].localeCompare(b[0]))
  const tgEntries = Object.entries(tgCounts).sort((a, b) => a[0].localeCompare(b[0]))

  const midnight = new Date(new Date().toDateString())
  const dayStart = (d: Date) => new Date(d.toDateString())
  const rows: KaderRow[] = players.map((p) => {
    const lastRated = p.gameStats[0]
    const current = p.availabilities.find((av) => {
      const s = dayStart(av.startDate)
      const e = av.endDate ? dayStart(av.endDate) : s
      return s <= midnight && midnight <= e
    })
    const next = p.availabilities.find((av) => dayStart(av.startDate) > midnight)
    return {
      availCurrent: current ? { reason: current.reason, endDate: current.endDate ? current.endDate.toISOString().slice(0, 10) : null } : null,
      availNext: next ? { reason: next.reason, startDate: next.startDate.toISOString().slice(0, 10) } : null,
      id: p.id,
      isExtra: !!selectedTeamId && p.teamId !== selectedTeamId,
      otherTeams: p.extraTeamIds.length
        ? playerTeamIds(p).filter((id) => id !== (selectedTeamId ?? p.teamId)).map((id) => teamNames.get(id) ?? '').filter(Boolean)
        : [],
      firstName: p.firstName,
      lastName: p.lastName,
      position: p.position,
      subTeam: p.subTeam ?? null,
      trainingGroup: p.trainingGroup ?? null,
      jersey: p.jerseyNumber ?? null,
      age: calculateAge(p.birthDate),
      birthYear: p.birthDate.getUTCFullYear(),
      isCaptain: p.isCaptain,
      coachScore: lastRated?.coachRating ?? null,
      status: p.status,
      statusUntil: p.statusUntil ? p.statusUntil.toISOString() : null,
      cornerRoles: toRoleViews(p.cornerRoles),
      needsAttention: p.needsAttention,
      attentionNote: p.attentionNote,
    }
  })

  // Spalten-Sichtbarkeit aus den Einstellungen des gewählten Teams (nur bei Einzelteam-Auswahl)
  let visibleColumns = {}
  if (selectedTeamId) {
    const team = await prisma.team.findUnique({
      where: { id: selectedTeamId },
      select: { showSubTeam: true, showTrainingGroup: true, showCoachScore: true },
    })
    if (team)
      visibleColumns = {
        subTeam: team.showSubTeam,
        trainingGroup: team.showTrainingGroup,
        coachScore: team.showCoachScore,
      }
  }

  return (
    <div>
      <UpcomingBirthdays />

      <div className="grid grid-cols-3 gap-3 mb-4">
        <Metric label="Spielerinnen" value={String(totalPlayers)} sub={`${goalkeepers} Torhüter`} />
        <Metric label="Ø Alter" value={avgAge} sub="Jahre" />
        <Metric label="Verfügbar" value={String(available)} sub={`${totalPlayers - available} verletzt / krank / Aufbau`} />
      </div>

      {(subEntries.length > 0 || tgEntries.length > 0) && (
        <div className="grid md:grid-cols-2 gap-3 mb-4">
          {subEntries.length > 0 && (
            <FilterCard
              title="Unterteams"
              entries={subEntries}
              active={filterSub}
              param="sub"
              otherParam="tg"
              otherValue={filterTg}
            />
          )}
          {tgEntries.length > 0 && (
            <FilterCard
              title="Trainingsgruppen"
              entries={tgEntries}
              active={filterTg}
              param="tg"
              otherParam="sub"
              otherValue={filterSub}
            />
          )}
        </div>
      )}

      <div className="card">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-medium">Kader</h2>
          <div className="flex gap-2">
            <a href="/api/export/players" className="btn" download>CSV-Export</a>
            <Link href="/players/new" className="btn btn-primary">+ Spielerin</Link>
          </div>
        </div>
        <KaderTable
          rows={rows}
          teamId={selectedTeamId}
          initialSub={filterSub}
          initialTg={filterTg}
          visible={visibleColumns}
          editable={perms.KADER.edit}
          cornerJobs={await loadCornerJobs()}
          medical={canMedical(getSession())}
          teams={allTeams
            .filter((t) => !t.archived && t.kind === 'PLAYERS')
            .map((t) => ({ id: t.id, label: teamLabel(t, { withName: true }), adult: isAdultCategory(t.category) }))}
        />
      </div>
    </div>
  )
}

function Metric({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="stat-tile">
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  )
}

function FilterCard({
  title,
  entries,
  active,
  param,
  otherParam,
  otherValue,
}: {
  title: string
  entries: [string, number][]
  active: string
  param: 'sub' | 'tg'
  otherParam: 'sub' | 'tg'
  otherValue: string
}) {
  const total = entries.reduce((s, [, n]) => s + n, 0)
  const href = (val: string) => {
    const p = new URLSearchParams()
    if (val) p.set(param, val)
    if (otherValue) p.set(otherParam, otherValue)
    const q = p.toString()
    return `/${q ? `?${q}` : ''}`
  }
  return (
    <div className="bg-bg-secondary rounded-md p-3">
      <div className="text-xs text-ink-secondary mb-2">
        {title} <span className="text-ink-tertiary">· {total}</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <Link
          href={href('')}
          className={`text-xs px-2 py-0.5 rounded-full border ${
            active === ''
              ? 'bg-accent text-white border-accent'
              : 'border-border-tertiary text-ink-secondary hover:bg-bg-primary'
          }`}
        >
          Alle
        </Link>
        {entries.map(([name, n]) => {
          const isActive = active === name
          return (
            <Link
              key={name}
              href={href(isActive ? '' : name)}
              className={`text-xs px-2 py-0.5 rounded-full border ${
                isActive
                  ? 'bg-accent text-white border-accent'
                  : 'border-border-tertiary text-ink-secondary hover:bg-bg-primary'
              }`}
            >
              {name} <span className={isActive ? 'opacity-80' : 'text-ink-tertiary'}>· {n}</span>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
