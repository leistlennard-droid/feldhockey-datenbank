import { prisma } from '@/lib/prisma'
import { absenceToPlayerStatus } from '@/lib/labels'

// Statusarten, die durch einen Ausfall verursacht sein können (Cache).
const OUT_STATUSES = new Set(['INJURED', 'ILL', 'SUSPENDED', 'RETURNING'])

// Spielt den Player.status-Cache (status/statusUntil/statusNote) aus den
// offenen Ausfällen wieder ein. Idempotent — von allen Absence-Mutationen genutzt.
export async function syncPlayerStatusFromAbsences(playerId: string) {
  const player = await prisma.player.findUnique({ where: { id: playerId } })
  if (!player || player.status === 'INACTIVE') return

  const open = await prisma.absence.findMany({
    where: { playerId, actualReturn: null },
    orderBy: { startDate: 'desc' },
  })

  if (open.length > 0) {
    const a = open[0]
    await prisma.player.update({
      where: { id: playerId },
      data: {
        status: absenceToPlayerStatus(a.type) as any,
        statusUntil: a.expectedReturn ?? null,
        statusNote: a.diagnosis ?? null,
      },
    })
  } else if (OUT_STATUSES.has(player.status)) {
    await prisma.player.update({
      where: { id: playerId },
      data: { status: 'AVAILABLE', statusUntil: null, statusNote: null },
    })
  }
}
