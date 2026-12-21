import { prisma } from '@/lib/prisma'
import { playerTeamWhere } from '@/lib/team'
import { calculateAge, statusLabel, positionLabel, ATHLETIC_TESTS } from '@/lib/labels'
import { absenceDays } from '@/lib/metrics'

function cell(v: unknown): string {
  const s = v == null ? '' : String(v)
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export async function GET() {
  const players = await prisma.player.findMany({
    where: playerTeamWhere(),
    orderBy: [{ team: { category: 'asc' } }, { lastName: 'asc' }],
    include: {
      team: true,
      athleticTests: { orderBy: { testedAt: 'desc' } },
      gameStats: { orderBy: { date: 'desc' } },
      absences: true,
    },
  })

  const header = [
    'Nachname', 'Vorname', 'Team', 'Unterteam', 'Trainingsgruppe', 'Position', 'Alternativposition', 'Status', 'Alter', 'Nummer', 'Handynummer',
    ...ATHLETIC_TESTS.map((t) => `${t.label} (${t.unit})`),
    'Letzter Coach-Score', 'Ausfalltage gesamt',
  ]

  const lines = [header.map(cell).join(';')]
  for (const p of players) {
    const latest: Record<string, number | null> = {}
    for (const def of ATHLETIC_TESTS) {
      latest[def.type] = p.athleticTests.find((t) => t.testType === def.type)?.value ?? null
    }
    const lastRated = p.gameStats.find((g) => g.coachRating != null)
    const days = p.absences.reduce((s, a) => s + absenceDays(a.startDate, a.actualReturn), 0)
    lines.push(
      [
        p.lastName, p.firstName, `${p.team.category} ${p.team.name}`, p.subTeam ?? '', p.trainingGroup ?? '',
        positionLabel(p.position), p.altPosition ? positionLabel(p.altPosition) : '',
        statusLabel(p.status),
        calculateAge(p.birthDate), p.jerseyNumber ?? '', p.phone ?? '',
        ...ATHLETIC_TESTS.map((t) => latest[t.type] ?? ''),
        lastRated?.coachRating ?? '', days,
      ].map(cell).join(';'),
    )
  }

  const csv = '﻿' + lines.join('\r\n')
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="kader-export-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  })
}
