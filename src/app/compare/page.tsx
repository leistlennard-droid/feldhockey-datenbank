import { prisma } from '@/lib/prisma'
import { CompareView } from '@/components/CompareView'
import { playerTeamWhere } from '@/lib/team'
import { getPerms } from '@/lib/permissions'
import { NoAccess } from '@/components/NoAccess'
import { ATHLETIC_TESTS } from '@/lib/labels'

export const dynamic = 'force-dynamic'

export default async function ComparePage() {
  if (!(await getPerms()).KADER.view) return <NoAccess area="Vergleich" />
  const players = await prisma.player.findMany({
    where: playerTeamWhere(),
    orderBy: [{ position: 'asc' }, { lastName: 'asc' }],
    include: {
      athleticTests: { orderBy: { testedAt: 'desc' } },
      gameStats: { orderBy: { date: 'desc' }, take: 20 },
    },
  })

  const simplified = players.map((p) => {
    const tests: Record<string, number | null> = {}
    for (const def of ATHLETIC_TESTS) {
      tests[def.type] = p.athleticTests.find((t) => t.testType === def.type)?.value ?? null
    }
    const rated = p.gameStats.filter((g) => g.coachRating != null)
    return {
      id: p.id,
      name: `${p.firstName} ${p.lastName}`,
      position: p.position,
      tests,
      games: p.gameStats.length,
      avgRating: rated.length
        ? Number((rated.reduce((s, g) => s + (g.coachRating ?? 0), 0) / rated.length).toFixed(2))
        : null,
      goals: p.gameStats.reduce((s, g) => s + g.goals, 0),
      assists: p.gameStats.reduce((s, g) => s + g.assists, 0),
    }
  })

  return (
    <div>
      <h1 className="page-title mb-4">Spielerinnen-Vergleich</h1>
      <CompareView players={simplified} />
    </div>
  )
}
