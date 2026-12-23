import Link from 'next/link'
import { getTeams } from '@/lib/team'
import { TeamManager } from '@/components/TeamManager'
import { SpondImport } from '@/components/SpondImport'
import { getSession, isAdmin } from '@/lib/session'

export const dynamic = 'force-dynamic'

export default async function TeamsPage() {
  const teams = await getTeams()
  const admin = isAdmin(getSession())

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-2 mb-5">
        <div>
          <h1 className="page-title mb-1">Mannschaften</h1>
          <p className="page-subtitle">Mannschaften anlegen und bearbeiten. Die Saison ist optional.</p>
        </div>
        {admin && <Link href="/teams/neue-saison" className="btn">Neue Saison anlegen</Link>}
      </div>

      <TeamManager teams={teams} canDelete={admin} canStaff={admin} />

      <h2 className="text-sm font-medium text-ink-secondary mt-6 mb-2">Werkzeuge</h2>
      <SpondImport teams={teams.filter((t) => !t.archived && t.kind === 'PLAYERS')} />
      {admin && (
      <div className="card mb-4 flex flex-col sm:flex-row sm:items-center gap-2">
        <div className="flex-1 text-sm">
          <div className="font-medium">Daten-Backup</div>
          <div className="text-ink-secondary text-xs">
            Sicherung aller Daten als JSON, ohne die Antworten aus den Fragebögen. Automatisches Tages-Backup
            läuft zusätzlich (falls Supabase-Storage konfiguriert).
          </div>
        </div>
        <a href="/api/backup" className="btn shrink-0">
          Backup herunterladen
        </a>
      </div>
      )}
    </div>
  )
}
