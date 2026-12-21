import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { playerTeamWhere } from '@/lib/team'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Heutige Geburtstage (Europe/Berlin) — für den kurzen In-App-Hinweis.
export async function GET() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Berlin',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(new Date())
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value)
  const tDay = get('day')
  const tMonth = get('month')
  const tYear = get('year')

  const players = await prisma.player.findMany({
    where: { leftAt: null, ...playerTeamWhere() },
    select: { firstName: true, lastName: true, birthDate: true },
  })

  const names = players
    .filter((p) => {
      const d = new Date(p.birthDate)
      return d.getUTCDate() === tDay && d.getUTCMonth() + 1 === tMonth
    })
    .map((p) => {
      const age = tYear - new Date(p.birthDate).getUTCFullYear()
      return `${p.firstName} ${p.lastName} (${age})`
    })

  return NextResponse.json({ date: `${tDay}.${tMonth}.`, count: names.length, names })
}
