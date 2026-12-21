import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { getSelectedTeamId } from '@/lib/team'
import { formatDate } from '@/lib/labels'
import { lineupModeLabel, defaultFormation, type LineupMode } from '@/lib/lineup'
import { DeleteEntryButton } from '@/components/DeleteEntryButton'

export const dynamic = 'force-dynamic'

export default async function LineupsPage() {
  const teamId = getSelectedTeamId()
  const [lineups, trashCount] = await Promise.all([
    prisma.lineup.findMany({
      where: { ...(teamId ? { teamId } : {}), deletedAt: null },
      orderBy: { date: 'desc' },
      include: { team: true },
    }),
    prisma.lineup.count({
      where: { ...(teamId ? { teamId } : {}), deletedAt: { not: null } },
    }),
  ])

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <h1 className="page-title">Aufstellungen</h1>
        <Link href="/lineups/trash" className="text-xs text-ink-secondary hover:underline">
          Papierkorb{trashCount > 0 ? ` (${trashCount})` : ''}
        </Link>
      </div>
      <p className="page-subtitle mb-5">Gespeicherte Aufstellungen. Neue erstellst du im <strong>Kader</strong>: Spielerinnen anhaken → „Aufstellung erstellen“.</p>

      <div className="card">
        <table className="table-list">
          <thead>
            <tr><th>Datum</th><th>Gegner</th><th>Modus</th><th>Grundordnung</th><th>Mannschaft</th><th>Team</th><th></th></tr>
          </thead>
          <tbody>
            {lineups.map((l) => (
              <tr key={l.id} className="hover:bg-bg-secondary">
                <td>
                  <Link href={`/lineups/${l.id}`} className="font-medium hover:text-accent">
                    {formatDate(l.date)}
                  </Link>
                </td>
                <td>{l.opponent ?? '—'}</td>
                <td>{lineupModeLabel(l.mode)}</td>
                <td>
                  {l.mode === 'HALLE'
                    ? <span className="text-ink-tertiary">—</span>
                    : <span className="pill">{l.formation ?? defaultFormation(l.mode as LineupMode)}</span>}
                </td>
                <td className="text-ink-secondary">{l.subTeam ?? '—'}</td>
                <td className="text-ink-secondary">{l.team ? l.team.category : '—'}</td>
                <td className="text-right whitespace-nowrap">
                  <Link href={`/lineups/${l.id}`} className="btn text-xs mr-1">Öffnen</Link>
                  <DeleteEntryButton
                    url={`/api/lineups/${l.id}`}
                    label="×"
                    confirmText="Aufstellung in den Papierkorb verschieben?"
                  />
                </td>
              </tr>
            ))}
            {lineups.length === 0 && (
              <tr><td colSpan={7}>
                <span className="block font-semibold text-ink-primary">Noch keine Aufstellung</span>
                <span className="block mt-1">Am schnellsten: im Kader die Spielerinnen für das Spiel auswählen und „Aufstellung erstellen“ tippen.</span>
              </td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
