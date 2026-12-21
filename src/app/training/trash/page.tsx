import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { getSelectedTeamId } from '@/lib/team'
import { formatDate } from '@/lib/labels'
import { DeleteEntryButton } from '@/components/DeleteEntryButton'
import { RestoreButton } from '@/components/RestoreButton'

export const dynamic = 'force-dynamic'

export default async function TrainingTrashPage() {
  const teamId = getSelectedTeamId()
  const plans = await prisma.seasonPlan.findMany({
    where: { ...(teamId ? { teamId } : {}), deletedAt: { not: null } },
    orderBy: { deletedAt: 'desc' },
  })

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <h1 className="page-title">Papierkorb · Saisonpläne</h1>
        <Link href="/training" className="text-xs text-ink-secondary hover:underline">
          ← zurück zu Training
        </Link>
      </div>
      <p className="text-sm text-ink-secondary mb-4">
        <strong>Wiederherstellen</strong> holt den Plan zurück,
        <strong> Endgültig löschen</strong> entfernt ihn inkl. Phasen/Terminen unwiderruflich.
      </p>
      <div className="card">
        <table className="table-list">
          <thead>
            <tr><th>Name</th><th>Saison</th><th>Gelöscht</th><th></th></tr>
          </thead>
          <tbody>
            {plans.map((p) => (
              <tr key={p.id} className="hover:bg-bg-secondary">
                <td className="font-medium">{p.name}</td>
                <td className="text-ink-secondary">{p.season}</td>
                <td className="text-ink-tertiary text-xs">
                  {p.deletedAt ? formatDate(p.deletedAt) : '—'}
                </td>
                <td className="text-right whitespace-nowrap space-x-1">
                  <RestoreButton url={`/api/season-plans/${p.id}`} />
                  <DeleteEntryButton
                    url={`/api/season-plans/${p.id}?hard=true`}
                    label="Endgültig löschen"
                    confirmText="Endgültig löschen? Das kann NICHT rückgängig gemacht werden."
                  />
                </td>
              </tr>
            ))}
            {plans.length === 0 && (
              <tr><td colSpan={4} className="text-center text-ink-secondary py-4">Papierkorb ist leer.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
