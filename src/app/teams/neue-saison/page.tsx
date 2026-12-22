import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { getSession, isAdmin } from '@/lib/session'
import { NoAccess } from '@/components/NoAccess'
import { SeasonWizard, type WizardTeam } from '@/components/SeasonWizard'
import { teamLabel } from '@/lib/labels'

export const dynamic = 'force-dynamic'

export default async function NewSeasonPage() {
  if (!isAdmin(getSession())) return <NoAccess area="Saisonwechsel" />
  const teams = await prisma.team.findMany({
    where: { kind: 'PLAYERS' },
    orderBy: [{ category: 'asc' }, { name: 'asc' }],
    include: {
      players: {
        where: { leftAt: null },
        select: { id: true, firstName: true, lastName: true, birthDate: true, jerseyNumber: true },
        orderBy: [{ lastName: 'asc' }],
      },
    },
  })
  const data: WizardTeam[] = teams.map((t) => ({
    id: t.id,
    archived: t.archived,
    category: t.category.trim(),
    name: t.name,
    season: t.season,
    seasonType: t.seasonType,
    color: t.color,
    label: teamLabel(t, { withName: true }),
    players: t.players.map((p) => ({
      id: p.id,
      name: `${p.firstName} ${p.lastName}`,
      birthYear: p.birthDate.getUTCFullYear(),
      jersey: p.jerseyNumber,
    })),
  }))

  return (
    <div>
      <Link href="/teams" className="text-xs text-ink-secondary hover:underline">← zurück zu Mannschaften</Link>
      <h1 className="page-title mt-2 mb-1">Neue Saison anlegen</h1>
      <p className="page-subtitle mb-5">
        Alle Jugendmannschaften auf einmal: Die Spielerinnen werden nach Jahrgang den neuen Altersklassen zugeordnet. Du prüfst und verteilst, dann wird alles in einem Schritt angelegt. Die alte Saison bleibt mit allen Daten im Archiv.
      </p>
      <SeasonWizard teams={data} />
    </div>
  )
}
