import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { playerTeamWhere } from '@/lib/team'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']

// Geburtstage der kommenden 7 Tage (inkl. heute), Europe/Berlin.
export async function GET() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Berlin',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(new Date())
  const g = (t: string) => Number(parts.find((p) => p.type === t)?.value)
  // Basis = heutiger Kalendertag (Berlin), Mittag UTC gegen DST-Kanten
  const base = new Date(Date.UTC(g('year'), g('month') - 1, g('day'), 12))

  const players = await prisma.player.findMany({
    where: { leftAt: null, ...playerTeamWhere() },
    select: { firstName: true, lastName: true, birthDate: true },
  })

  const list: {
    name: string
    age: number
    date: string
    weekday: string
    daysUntil: number
    today: boolean
  }[] = []

  for (let off = 0; off < 7; off++) {
    const d = new Date(base.getTime() + off * 86_400_000)
    const day = d.getUTCDate()
    const month = d.getUTCMonth() + 1
    const year = d.getUTCFullYear()
    for (const p of players) {
      const b = new Date(p.birthDate)
      if (b.getUTCDate() === day && b.getUTCMonth() + 1 === month) {
        list.push({
          name: `${p.firstName} ${p.lastName}`,
          age: year - b.getUTCFullYear(),
          date: `${day}.${month}.`,
          weekday: WD[d.getUTCDay()],
          daysUntil: off,
          today: off === 0,
        })
      }
    }
  }

  list.sort((a, b) => a.daysUntil - b.daysUntil || a.name.localeCompare(b.name))
  return NextResponse.json({ count: list.length, list })
}
