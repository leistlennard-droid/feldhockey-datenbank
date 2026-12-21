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
      <h1 className="page-title mb-1">Mannschaften</h1>
      <p className="page-subtitle mb-5">Mannschaften anlegen und bearbeiten. Die Saison ist optional.</p>

      <TeamManager teams={teams} canDelete={admin} />

      <h2 className="text-sm font-medium text-ink-secondary mt-6 mb-2">Werkzeuge</h2>
      <SpondImport teams={teams.filter((t) => !t.archived)} />
      {admin && (
      <div className="card mb-4 flex flex-col sm:flex-row sm:items-center gap-2">
        <div className="flex-1 text-sm">
          <div className="font-medium">Daten-Backup</div>
          <div className="text-ink-secondary text-xs">
            Vollständige Sicherung aller Daten als JSON. Automatisches Tages-Backup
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
