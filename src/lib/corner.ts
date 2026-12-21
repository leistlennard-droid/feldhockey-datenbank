import { prisma } from '@/lib/prisma'

// Ecken-Jobs & Ränge (ersetzt Player.cornerOffense/cornerDefense)

export type CornerSideKey = 'OFFENSE' | 'DEFENSE'
export type CornerJobView = { id: string; side: CornerSideKey; name: string; minCount: number; order: number }
export type CornerRoleView = { jobId: string; side: CornerSideKey; name: string; rank: number }

export const CORNER_SIDE_LABEL: Record<CornerSideKey, string> = {
  OFFENSE: 'Offensiv',
  DEFENSE: 'Defensiv',
}

// Reihenfolge: offensiv vor defensiv, dann nach `order`, dann Name
export function sortJobs<T extends { side: CornerSideKey; order: number; name: string }>(jobs: T[]): T[] {
  return [...jobs].sort(
    (a, b) =>
      (a.side === b.side ? 0 : a.side === 'OFFENSE' ? -1 : 1) ||
      a.order - b.order ||
      a.name.localeCompare(b.name, 'de'),
  )
}

export async function loadCornerJobs(): Promise<CornerJobView[]> {
  const jobs = await prisma.cornerJob.findMany()
  return sortJobs(jobs.map((j) => ({ id: j.id, side: j.side, name: j.name, minCount: j.minCount, order: j.order })))
}

// Prisma-Include für Rollen inkl. Job
export const cornerRolesInclude = {
  cornerRoles: { include: { job: true } },
} as const

export function toRoleViews(
  roles: { jobId: string; rank: number; job: { side: CornerSideKey; name: string; order: number } }[],
): CornerRoleView[] {
  return sortJobs(
    roles.map((r) => ({ jobId: r.jobId, side: r.job.side, name: r.job.name, rank: r.rank, order: r.job.order })),
  ).map(({ jobId, side, name, rank }) => ({ jobId, side, name, rank }))
}
