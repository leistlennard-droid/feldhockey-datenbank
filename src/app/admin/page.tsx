import { prisma } from '@/lib/prisma'
import { getSession, isAdmin } from '@/lib/session'
import { seasonTypeLabel } from '@/lib/labels'
import { AdminUsers } from '@/components/AdminUsers'

export const dynamic = 'force-dynamic'

export default async function AdminPage() {
  const s = getSession()
  if (!isAdmin(s)) {
    return (
      <div className="card">
        <h1 className="page-title">Kein Zugriff</h1>
        <p className="text-sm text-ink-secondary">Dieser Bereich ist nur für Admins.</p>
      </div>
    )
  }

  const teams = await prisma.team.findMany({
    where: { archived: false },
    orderBy: [{ category: 'asc' }, { name: 'asc' }],
  })
  const teamOpts = teams.map((t) => ({
    id: t.id,
    label: [t.category, seasonTypeLabel(t.seasonType), t.name].filter(Boolean).join(' · '),
  }))

  return (
    <div>
      <h1 className="page-title mb-1">Benutzerverwaltung</h1>
      <p className="text-sm text-ink-secondary mb-4">
        Individuelle Zugänge mit Rolle und Team-Einschränkung. Rollen: <strong>Admin</strong>
        {' '}(alles + Verwaltung), <strong>Trainer</strong> (bearbeiten),
        {' '}<strong>Physio</strong> (inkl. medizinische Daten), <strong>Nur-Lesen</strong>.
        Den Trainer-Bereich (Trainerteam, Kandidaten, Gespräche) sehen nur Admins und Personen, denen die Trainer-Mannschaft
        ausdrücklich zugewiesen ist. Medizinische Details (Diagnosen, Ausfall-Notizen) sehen nur Physio/Admin.
      </p>
      <AdminUsers teams={teamOpts} />
    </div>
  )
}
