import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { getSelectedTeamId } from '@/lib/team'
import { formatDate } from '@/lib/labels'
import { lineupModeLabel } from '@/lib/lineup'
import { DeleteEntryButton } from '@/components/DeleteEntryButton'
import { RestoreButton } from '@/components/RestoreButton'

export const dynamic = 'force-dynamic'

export default async function LineupTrashPage() {
  const teamId = getSelectedTeamId()
  const lineups = await prisma.lineup.findMany({
    where: { ...(teamId ? { teamId } : {}), deletedAt: { not: null } },
    orderBy: { deletedAt: 'desc' },
    include: { team: true },
  })

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <h1 className="page-title">Papierkorb · Aufstellungen</h1>
        <Link href="/lineups" className="text-xs text-ink-secondary hover:underline">
          ← zurück zu Aufstellungen
        </Link>
      </div>
      <p className="text-sm text-ink-secondary mb-4">
        Gelöschte Aufstellungen. <strong>Wiederherstellen</strong> holt sie zurück,
        <strong> Endgültig löschen</strong> entfernt sie unwiderruflich.
      </p>

      <div className="card">
        <table className="table-list">
          <thead>
            <tr>
              <th>Datum</th><th>Gegner</th><th>Modus</th><th>Mannschaft</th>
              <th>Team</th><th>Gelöscht</th><th></th>
            </tr>
          </thead>
          <tbody>
            {lineups.map((l) => (
              <tr key={l.id} className="hover:bg-bg-secondary">
                <td className="font-medium">{formatDate(l.date)}</td>
                <td>{l.opponent ?? '—'}</td>
                <td>{lineupModeLabel(l.mode)}</td>
                <td className="text-ink-secondary">{l.subTeam ?? '—'}</td>
                <td className="text-ink-secondary">{l.team ? l.team.category : '—'}</td>
                <td className="text-ink-tertiary text-xs">
                  {l.deletedAt ? formatDate(l.deletedAt) : '—'}
                </td>
                <td className="text-right whitespace-nowrap space-x-1">
                  <RestoreButton url={`/api/lineups/${l.id}`} />
                  <DeleteEntryButton
                    url={`/api/lineups/${l.id}?hard=true`}
                    label="Endgültig löschen"
                    confirmText="Endgültig löschen? Das kann NICHT rückgängig gemacht werden."
                  />
                </td>
              </tr>
            ))}
            {lineups.length === 0 && (
              <tr>
                <td colSpan={7} className="text-center text-ink-secondary py-4">
                  Papierkorb ist leer.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
