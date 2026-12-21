import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { getSelectedTeamId } from '@/lib/team'
import { DeleteEntryButton } from '@/components/DeleteEntryButton'
import { NewSeasonPlan } from '@/components/NewSeasonPlan'
import { getPerms } from '@/lib/permissions'
import { NoAccess } from '@/components/NoAccess'

export const dynamic = 'force-dynamic'

export default async function TrainingPage() {
  if (!(await getPerms()).TRAINING.view) return <NoAccess area="Training" />
  const teamId = getSelectedTeamId()
  const where = { ...(teamId ? { teamId } : {}), deletedAt: null }
  const [plans, trashCount] = await Promise.all([
    prisma.seasonPlan.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { phases: true, keyDates: true, units: true } } },
    }),
    prisma.seasonPlan.count({
      where: { ...(teamId ? { teamId } : {}), deletedAt: { not: null } },
    }),
  ])
  const defaultSeason = String(new Date().getFullYear())

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <h1 className="page-title">Training · Saisonplanung</h1>
        <Link href="/training/trash" className="text-xs text-ink-secondary hover:underline">
          Papierkorb{trashCount > 0 ? ` (${trashCount})` : ''}
        </Link>
      </div>
      <p className="page-subtitle mb-5">Saisonpläne mit Phasen und Terminen, daraus werden die Trainingseinheiten erstellt.</p>

      <div className="card mb-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="section-title mb-0">Saisonpläne</h3>
          <NewSeasonPlan teamId={teamId} defaultSeason={defaultSeason} />
        </div>
        <div className="overflow-x-auto -mx-4 px-4">
          <table className="table-list min-w-[640px]">
            <thead>
              <tr>
                <th>Name</th><th>Saison</th><th>Geltung</th>
                <th className="text-right">Phasen</th><th className="text-right">Termine</th>
                <th className="text-right">Einheiten</th><th></th>
              </tr>
            </thead>
            <tbody>
              {plans.map((p) => (
                <tr key={p.id} className="hover:bg-bg-secondary">
                  <td>
                    <Link href={`/training/${p.id}`} className="font-medium hover:text-accent">{p.name}</Link>
                  </td>
                  <td className="text-ink-secondary">{p.season}</td>
                  <td className="text-ink-secondary text-xs">
                    {[p.subTeam, p.trainingGroup].filter(Boolean).join(' · ') || 'ganzes Team'}
                  </td>
                  <td className="text-right">{p._count.phases}</td>
                  <td className="text-right">{p._count.keyDates}</td>
                  <td className="text-right">{p._count.units}</td>
                  <td className="text-right whitespace-nowrap">
                    <Link href={`/training/${p.id}`} className="btn text-xs mr-1">Öffnen</Link>
                    <DeleteEntryButton
                      url={`/api/season-plans/${p.id}`}
                      label="×"
                      confirmText="Saisonplan in den Papierkorb verschieben?"
                    />
                  </td>
                </tr>
              ))}
              {plans.length === 0 && (
                <tr><td colSpan={7}>
                  <span className="block font-semibold text-ink-primary">Noch kein Saisonplan</span>
                  <span className="block mt-1">Ein Saisonplan teilt die Saison in Phasen und Termine. Daraus entstehen die Trainingseinheiten. Starte oben mit „+ Neuer Saisonplan“ oder baue zuerst deine Übungs-Bibliothek auf.</span>
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
