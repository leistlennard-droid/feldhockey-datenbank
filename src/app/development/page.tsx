import { prisma } from '@/lib/prisma'
import { playerTeamWhere } from '@/lib/team'
import { getPerms } from '@/lib/permissions'
import { NoAccess } from '@/components/NoAccess'
import { buildPlayerSeries } from '@/lib/development'
import { DevelopmentView, type DevPlayer } from '@/components/DevelopmentView'

export const dynamic = 'force-dynamic'

export default async function DevelopmentPage() {
  if (!(await getPerms()).KADER.view) return <NoAccess area="Entwicklung" />
  const players = await prisma.player.findMany({
    where: { status: { not: 'INACTIVE' }, ...playerTeamWhere() },
    orderBy: [{ lastName: 'asc' }],
    include: {
      skillAssessments: { orderBy: { date: 'asc' } },
      characterRatings: { orderBy: { ratedAt: 'asc' } },
      athleticTests: { orderBy: { testedAt: 'asc' } },
    },
  })

  const devPlayers: DevPlayer[] = players.map((p) => ({
    id: p.id,
    name: `${p.firstName} ${p.lastName}`,
    series: buildPlayerSeries(p),
  }))

  return (
    <div>
      <h1 className="page-title mb-1">Entwicklung</h1>
      <p className="page-subtitle mb-5">Wie sich die Mannschaft je Kennzahl entwickelt.</p>
      <DevelopmentView players={devPlayers} />
    </div>
  )
}
