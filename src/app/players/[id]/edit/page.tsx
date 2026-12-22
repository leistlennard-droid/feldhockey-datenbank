import { notFound } from 'next/navigation'
import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { getTeams } from '@/lib/team'
import { PlayerForm, type PlayerInitial } from '@/components/PlayerForm'
import { AvailabilityManager, type AvailabilityRow } from '@/components/AvailabilityManager'
import { getPerms } from '@/lib/permissions'

export const dynamic = 'force-dynamic'

function isoDay(d: Date | null | undefined): string {
  return d ? d.toISOString().slice(0, 10) : ''
}

export default async function EditPlayerPage({ params }: { params: { id: string } }) {
  const [player, teams, availabilities, perms] = await Promise.all([
    prisma.player.findUnique({ where: { id: params.id } }),
    getTeams(),
    prisma.availability.findMany({ where: { playerId: params.id }, orderBy: { startDate: 'desc' } }),
    getPerms(),
  ])
  if (!player) notFound()

  const availRows: AvailabilityRow[] = availabilities.map((a) => ({
    id: a.id,
    reason: a.reason,
    startDate: a.startDate.toISOString().slice(0, 10),
    endDate: a.endDate ? a.endDate.toISOString().slice(0, 10) : null,
    note: a.note,
  }))

  const initial: PlayerInitial = {
    id: player.id,
    firstName: player.firstName,
    lastName: player.lastName,
    birthDate: isoDay(player.birthDate),
    position: player.position,
    altPosition: player.altPosition ?? null,
    jerseyNumber: player.jerseyNumber ?? null,
    subTeam: player.subTeam ?? null,
    trainingGroup: player.trainingGroup ?? null,
    phone: player.phone ?? null,
    isCaptain: player.isCaptain,
    teamId: player.teamId,
  }

  return (
    <div>
      <Link href={`/players/${player.id}`} className="text-xs text-ink-secondary hover:underline mb-3 inline-block">
        ← zurück zum Profil
      </Link>
      <h1 className="page-title mb-4">
        Stammdaten bearbeiten — {player.firstName} {player.lastName}
      </h1>
      <PlayerForm teams={teams.filter((t) => t.kind === 'PLAYERS')} initial={initial} />

      <div className="card mt-4">
        <h3 className="section-title">Abwesenheiten (Urlaub, LK-Fahrt, Arbeit …)</h3>
        <p className="text-xs text-ink-secondary mb-2">
          Geplante Abwesenheiten — getrennt von Verletzungen/Krankheit.
        </p>
        <AvailabilityManager playerId={player.id} entries={availRows} editable={perms.KADER.edit} />
      </div>
    </div>
  )
}
