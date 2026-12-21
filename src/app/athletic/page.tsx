import { EmptyState } from '@/components/EmptyState'
import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { formatDate, testTypeLabel, ATHLETIC_TEST_TYPES, ATHLETIC_TESTS } from '@/lib/labels'
import { athleticTeamWhere, playerTeamWhere } from '@/lib/team'
import { median, trendDirection, vsMedian } from '@/lib/metrics'
import {
  AthleticOverviewTable,
  AthleticAllTestsTable,
  type AthleticPlayerRow,
  type AthleticTestRow,
} from '@/components/AthleticTables'
import { AthleticTemplateIO } from '@/components/AthleticTemplateIO'
import { getPerms } from '@/lib/permissions'
import { NoAccess } from '@/components/NoAccess'

export const dynamic = 'force-dynamic'

export default async function AthleticPage() {
  if (!(await getPerms()).TRAINING.view) return <NoAccess area="Athletik" />
  const since = new Date()
  since.setDate(since.getDate() - 90)

  // beide Abfragen parallel (unabhängig) → weniger Wartezeit
  const [rosterRaw, tests] = await Promise.all([
    prisma.player.findMany({
      where: { ...playerTeamWhere(), leftAt: null },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
      select: { id: true, firstName: true, lastName: true, subTeam: true },
    }),
    prisma.athleticTest.findMany({
      where: {
        testedAt: { gte: since },
        testType: { in: ATHLETIC_TEST_TYPES as any },
        ...athleticTeamWhere(),
      },
      orderBy: { testedAt: 'desc' },
      include: { player: { select: { firstName: true, lastName: true, position: true } } },
    }),
  ])
  const roster = rosterRaw.map((p) => ({
    id: p.id,
    name: `${p.firstName} ${p.lastName}`,
    subTeam: p.subTeam ?? '',
  }))

  // Pro Spielerin: letzter & vorletzter Wert je Testtyp
  type Acc = { name: string; position: string; latest: Record<string, number>; prev: Record<string, number> }
  const acc = new Map<string, Acc>()
  for (const t of tests) {
    let row = acc.get(t.playerId)
    if (!row) {
      row = { name: `${t.player.firstName} ${t.player.lastName}`, position: t.player.position, latest: {}, prev: {} }
      acc.set(t.playerId, row)
    }
    if (row.latest[t.testType] == null) row.latest[t.testType] = t.value
    else if (row.prev[t.testType] == null) row.prev[t.testType] = t.value
  }

  // Team-Median je Testtyp (auf Basis der jeweils letzten Werte)
  const medians: Record<string, number | null> = {}
  for (const def of ATHLETIC_TESTS) {
    const vals = Array.from(acc.values())
      .map((r) => r.latest[def.type])
      .filter((v): v is number => v != null)
    medians[def.type] = median(vals)
  }

  const overviewRows: AthleticPlayerRow[] = Array.from(acc.entries()).map(([playerId, r]) => {
    const values: Record<string, number | null> = {}
    const trends: AthleticPlayerRow['trends'] = {}
    const flags: AthleticPlayerRow['flags'] = {}
    for (const def of ATHLETIC_TESTS) {
      const v = r.latest[def.type] ?? null
      values[def.type] = v
      trends[def.type] = trendDirection(v, r.prev[def.type], def.better)
      flags[def.type] = vsMedian(v, medians[def.type], def.better)
    }
    return { playerId, name: r.name, position: r.position, values, trends, flags }
  })

  const allRows: AthleticTestRow[] = tests.map((t) => ({
    id: t.id,
    date: formatDate(t.testedAt),
    ts: t.testedAt.getTime(),
    player: `${t.player.firstName} ${t.player.lastName}`,
    test: testTypeLabel(t.testType),
    value: t.value,
    unit: t.unit,
  }))

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between mb-1">
        <h1 className="page-title">Athletik-Übersicht</h1>
        <div className="flex flex-wrap items-start gap-2 sm:justify-end">
          <AthleticTemplateIO roster={roster} />
          <Link href="/athletic/new" className="btn btn-primary">+ Testtag erfassen</Link>
        </div>
      </div>
      <p className="page-subtitle mb-5">Letzte Messung je Spielerin (90 Tage). Grün/Rot = besser/schlechter als der Team-Median.</p>

      {allRows.length === 0 ? (
        <div className="card">
          <EmptyState
            title="Noch kein Testtag in den letzten 90 Tagen"
            text="Erfasse einen Testtag für die ganze Mannschaft auf einmal oder trage die Werte in die Excel-Vorlage ein und importiere sie. Danach siehst du hier je Spielerin den Stand gegen den Team-Median."
            action={{ label: '+ Testtag erfassen', href: '/athletic/new' }}
          />
        </div>
      ) : (
        <>
          <div className="card mb-4">
            <h3 className="section-title">Aktueller Stand je Spielerin</h3>
            <AthleticOverviewTable rows={overviewRows} medians={medians} />
          </div>

          <div className="card">
            <h3 className="section-title">Alle Tests · letzte 90 Tage</h3>
            <AthleticAllTestsTable rows={allRows} />
          </div>
        </>
      )}
    </div>
  )
}
