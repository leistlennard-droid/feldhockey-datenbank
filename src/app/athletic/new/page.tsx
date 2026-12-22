import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { playerTeamIds } from '@/lib/playerTeams'
import { getTeams, getSelectedTeamId } from '@/lib/team'
import { TestDayForm } from '@/components/TestDayForm'
import { teamLabel } from '@/lib/labels'

export const dynamic = 'force-dynamic'

export default async function NewTestDayPage() {
  const [teams, players] = await Promise.all([
    getTeams(),
    prisma.player.findMany({
      where: { status: { not: 'INACTIVE' } },
      orderBy: [{ lastName: 'asc' }],
      select: { id: true, firstName: true, lastName: true, teamId: true, extraTeamIds: true },
    }),
  ])
  const selected = getSelectedTeamId()

  return (
    <div>
      <Link href="/athletic" className="text-xs text-ink-secondary hover:underline mb-3 inline-block">
        ← zurück zur Athletik-Übersicht
      </Link>
      <h1 className="page-title mb-1">Testtag erfassen</h1>
      <p className="text-sm text-ink-secondary mb-4">
        Ganze Mannschaft auf einmal: Team &amp; Datum wählen, Werte ins Raster eintragen.
      </p>
      <TestDayForm
        teams={teams.filter((t) => t.kind === 'PLAYERS').map((t) => ({ id: t.id, label: teamLabel(t, { withName: true }) }))}
        players={players.map((p) => ({ id: p.id, name: `${p.firstName} ${p.lastName}`, teamIds: playerTeamIds(p) }))}
        defaultTeamId={selected ?? ''}
      />
    </div>
  )
}
