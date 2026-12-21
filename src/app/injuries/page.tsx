import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { viaPlayerTeamWhere } from '@/lib/team'
import { getPerms } from '@/lib/permissions'
import { NoAccess } from '@/components/NoAccess'
import { absenceTypeLabel, bodySideShort, formatDate } from '@/lib/labels'
import { absenceDays } from '@/lib/metrics'
import { RegionStatsTable, type RegionStatRow, type RegionDetail } from '@/components/RegionStatsTable'

export const dynamic = 'force-dynamic'

function regionLabel(region: string | null, side: string | null): string {
  if (!region) return '— (keine Region)'
  return `${region}${side ? ' ' + bodySideShort(side) : ''}`
}

function Tile({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="card">
      <div className="text-[11px] text-ink-secondary">{label}</div>
      <div className="text-2xl font-medium">{value}</div>
      {sub && <div className="text-[11px] text-ink-tertiary mt-0.5">{sub}</div>}
    </div>
  )
}

export default async function InjuriesPage() {
  const perms = await getPerms()
  if (!perms.KADER.view) return <NoAccess area="Verletzungen" />
  const medical = perms.MEDICAL.view

  const absences = await prisma.absence.findMany({
    where: viaPlayerTeamWhere(),
    orderBy: { startDate: 'desc' },
    include: { player: { select: { id: true, firstName: true, lastName: true } } },
  })

  const open = absences.filter((a) => !a.actualReturn)
  const closed = absences.filter((a) => a.actualReturn)
  const totalDays = absences.reduce((s, a) => s + absenceDays(a.startDate, a.actualReturn), 0)
  const avgClosed = closed.length
    ? Math.round(closed.reduce((s, a) => s + absenceDays(a.startDate, a.actualReturn), 0) / closed.length)
    : 0

  // Nach Art
  const byType = new Map<string, { count: number; days: number }>()
  for (const a of absences) {
    const e = byType.get(a.type) ?? { count: 0, days: 0 }
    e.count++
    e.days += absenceDays(a.startDate, a.actualReturn)
    byType.set(a.type, e)
  }
  const typeRows = [...byType.entries()].sort((x, y) => y[1].count - x[1].count)

  // Nach Körperregion (+ Seite) — inkl. Detail-Liste für Hover (wer & welche Verletzung)
  const byRegion = new Map<string, { count: number; days: number; details: RegionDetail[] }>()
  for (const a of absences) {
    if (!a.bodyRegion) continue
    const key = regionLabel(a.bodyRegion, a.bodySide)
    const e = byRegion.get(key) ?? { count: 0, days: 0, details: [] }
    e.count++
    e.days += absenceDays(a.startDate, a.actualReturn)
    e.details.push({
      player: `${a.player.firstName} ${a.player.lastName}`,
      label: medical && a.diagnosis ? a.diagnosis : absenceTypeLabel(a.type),
      period: `${formatDate(a.startDate)} – ${a.actualReturn ? formatDate(a.actualReturn) : 'offen'}`,
    })
    byRegion.set(key, e)
  }
  const regionData: RegionStatRow[] = [...byRegion.entries()]
    .sort((x, y) => y[1].count - x[1].count)
    .map(([region, e]) => ({ region, count: e.count, days: e.days, details: e.details }))

  // Wiederkehrend: gleiche Spielerin + gleiche Region ≥ 2×
  const recur = new Map<string, { player: string; playerId: string; region: string; count: number }>()
  for (const a of absences) {
    if (!a.bodyRegion) continue
    const region = regionLabel(a.bodyRegion, a.bodySide)
    const key = `${a.playerId}__${region}`
    const name = `${a.player.firstName} ${a.player.lastName}`
    const e = recur.get(key) ?? { player: name, playerId: a.playerId, region, count: 0 }
    e.count++
    recur.set(key, e)
  }
  const recurRows = [...recur.values()].filter((r) => r.count >= 2).sort((x, y) => y.count - x.count)

  // Top betroffene Spielerinnen (nach Ausfalltagen)
  const byPlayer = new Map<string, { name: string; playerId: string; count: number; days: number }>()
  for (const a of absences) {
    const name = `${a.player.firstName} ${a.player.lastName}`
    const e = byPlayer.get(a.playerId) ?? { name, playerId: a.playerId, count: 0, days: 0 }
    e.count++
    e.days += absenceDays(a.startDate, a.actualReturn)
    byPlayer.set(a.playerId, e)
  }
  const playerRows = [...byPlayer.values()].sort((x, y) => y.days - x.days).slice(0, 10)

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="page-title">Verletzungen · Statistik</h1>
        <Link href="/" className="text-xs text-ink-secondary hover:underline">← zum Kader</Link>
      </div>

      {absences.length === 0 ? (
        <div className="card"><p className="text-sm text-ink-secondary py-3">Noch keine Ausfälle erfasst.</p></div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4">
            <Tile label="Aktuell ausfallend" value={open.length} sub="offene Fälle" />
            <Tile label="Fälle gesamt" value={absences.length} sub={`${closed.length} abgeschlossen`} />
            <Tile label="Ausfalltage gesamt" value={totalDays} />
            <Tile label="Ø Dauer" value={`${avgClosed} T`} sub="abgeschlossene Fälle" />
            <Tile label="Betroffene Spielerinnen" value={byPlayer.size} />
          </div>

          <div className="grid md:grid-cols-2 gap-4 mb-4">
            {/* Aktuell ausfallend */}
            <div className="card">
              <h3 className="section-title">Aktuell ausfallend ({open.length})</h3>
              {open.length === 0 ? (
                <p className="text-sm text-ink-secondary py-2">Alle fit. 🎉</p>
              ) : (
                <table className="table-list">
                  <thead>
                    <tr><th>Spielerin</th><th>Art</th><th>Region</th><th className="text-right">seit</th><th className="text-right">Tage</th></tr>
                  </thead>
                  <tbody>
                    {open.map((a) => (
                      <tr key={a.id}>
                        <td className="font-medium">
                          <Link href={`/players/${a.player.id}`} className="hover:text-accent">
                            {a.player.firstName} {a.player.lastName}
                          </Link>
                          {medical && a.diagnosis && <div className="text-[11px] text-ink-tertiary">{a.diagnosis}</div>}
                        </td>
                        <td>{absenceTypeLabel(a.type)}</td>
                        <td>{a.bodyRegion ? regionLabel(a.bodyRegion, a.bodySide) : <span className="text-ink-tertiary">—</span>}</td>
                        <td className="text-right text-ink-secondary">{formatDate(a.startDate)}</td>
                        <td className="text-right">{absenceDays(a.startDate, null)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Nach Körperregion */}
            <div className="card">
              <h3 className="section-title">Nach Körperregion</h3>
              {regionData.length === 0 ? (
                <p className="text-sm text-ink-secondary py-2">Keine Körperregionen erfasst.</p>
              ) : (
                <>
                  <RegionStatsTable rows={regionData} />
                  <p className="text-[11px] text-ink-tertiary mt-2">
                    Mit der Maus über eine Region: welche Spielerinnen &amp; Verletzungen.
                  </p>
                </>
              )}
            </div>

            {/* Nach Art */}
            <div className="card">
              <h3 className="section-title">Nach Art</h3>
              <table className="table-list">
                <thead>
                  <tr><th>Art</th><th className="text-right">Fälle</th><th className="text-right">Ausfalltage</th></tr>
                </thead>
                <tbody>
                  {typeRows.map(([type, e]) => (
                    <tr key={type}>
                      <td className="font-medium">{absenceTypeLabel(type)}</td>
                      <td className="text-right">{e.count}</td>
                      <td className="text-right text-ink-secondary">{e.days}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Wiederkehrend */}
            <div className="card">
              <h3 className="section-title">Wiederkehrend (gleiche Region)</h3>
              {recurRows.length === 0 ? (
                <p className="text-sm text-ink-secondary py-2">Keine wiederkehrenden Verletzungen. 👍</p>
              ) : (
                <table className="table-list">
                  <thead>
                    <tr><th>Spielerin</th><th>Region</th><th className="text-right">Fälle</th></tr>
                  </thead>
                  <tbody>
                    {recurRows.map((r) => (
                      <tr key={`${r.playerId}-${r.region}`}>
                        <td className="font-medium">
                          <Link href={`/players/${r.playerId}`} className="hover:text-accent">{r.player}</Link>
                        </td>
                        <td>📍 {r.region}</td>
                        <td className="text-right"><span className="pill pill-warn">×{r.count}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* Top betroffen */}
          <div className="card">
            <h3 className="section-title">Top betroffene Spielerinnen (nach Ausfalltagen)</h3>
            <table className="table-list">
              <thead>
                <tr><th>Spielerin</th><th className="text-right">Fälle</th><th className="text-right">Ausfalltage</th></tr>
              </thead>
              <tbody>
                {playerRows.map((r) => (
                  <tr key={r.playerId}>
                    <td className="font-medium">
                      <Link href={`/players/${r.playerId}`} className="hover:text-accent">{r.name}</Link>
                    </td>
                    <td className="text-right">{r.count}</td>
                    <td className="text-right text-ink-secondary">{r.days}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
