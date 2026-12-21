import { getSession, isAdmin } from '@/lib/session'
import { loadPermMatrix, AREAS, CONFIGURABLE_ROLES } from '@/lib/permissions'
import { AdminPermissions } from '@/components/AdminPermissions'

export const dynamic = 'force-dynamic'

export default async function PermissionsPage() {
  if (!isAdmin(getSession())) {
    return (
      <div className="card">
        <h1 className="page-title">Kein Zugriff</h1>
        <p className="text-sm text-ink-secondary">Dieser Bereich ist nur für Admins.</p>
      </div>
    )
  }

  const matrix = await loadPermMatrix()
  const initial = CONFIGURABLE_ROLES.map(({ role, label }) => ({
    role,
    label,
    areas: AREAS.map((a) => ({
      key: a.key,
      label: a.label,
      view: matrix[role][a.key].view,
      edit: matrix[role][a.key].edit,
    })),
  }))

  return (
    <div>
      <h1 className="page-title mb-1">Zugriffsrechte</h1>
      <p className="text-sm text-ink-secondary mb-4">
        Lege je Rolle fest, welche Bereiche <strong>gesehen</strong> und <strong>bearbeitet</strong> werden
        dürfen. <strong>Admin</strong> hat immer vollen Zugriff. „Sehen" steuert Menü und Seiten,
        „Bearbeiten" die Eingabe-/Änderungsmöglichkeiten. Medizinische Details hängen am Bereich
        „Verletzungen & medizinische Daten".
      </p>
      <AdminPermissions initial={initial} />
    </div>
  )
}
