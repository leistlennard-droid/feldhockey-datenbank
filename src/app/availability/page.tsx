import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { playerTeamWhere, viaPlayerTeamWhere } from '@/lib/team'
import { getPerms } from '@/lib/permissions'
import { NoAccess } from '@/components/NoAccess'
import { AvailabilityQuickAdd } from '@/components/AvailabilityQuickAdd'
import { AvailabilityHeatmap, type HeatWeek } from '@/components/AvailabilityHeatmap'
import { AvailabilityTable, type AvailTableRow } from '@/components/AvailabilityTable'
import { availabilityReasonLabel, formatDate } from '@/lib/labels'

export const dynamic = 'force-dynamic'

const WEEKS = 8

export default async function AvailabilityPage({
  searchParams,
}: {
  searchParams: { w?: string }
}) {
  const perms = await getPerms()
  if (!perms.KADER.view) return <NoAccess area="Abwesenheiten" />
  // Fenster-Verschiebung in Wochen (Vor/Zurück je 8 Wochen)
  const weekOffset = Number.parseInt(searchParams?.w ?? '', 10) || 0
  const editable = perms.KADER.edit

  const [entries, players] = await Promise.all([
    prisma.availability.findMany({
      where: viaPlayerTeamWhere(),
      orderBy: { startDate: 'asc' },
      include: { player: { select: { id: true, firstName: true, lastName: true } } },
    }),
    prisma.player.findMany({
      where: { ...playerTeamWhere(), status: { not: 'INACTIVE' } },
      orderBy: [{ lastName: 'asc' }],
      select: { id: true, firstName: true, lastName: true },
    }),
  ])

  const dayStart = (d: Date) => new Date(d.toDateString())
  const midnight = dayStart(new Date())
  const isPast = (endOrStart: Date) => dayStart(endOrStart) < midnight

  // ---- Heatmap: pro Tag Anzahl abwesender Spielerinnen (nächste 8 Wochen) ----
  const gridStart = new Date(midnight)
  gridStart.setDate(gridStart.getDate() - ((gridStart.getDay() + 6) % 7) + weekOffset * 7) // Montag + Offset
  const gridEnd = new Date(gridStart)
  gridEnd.setDate(gridStart.getDate() + WEEKS * 7 - 1)
  const days: { date: Date; names: string[] }[] = []
  for (let i = 0; i < WEEKS * 7; i++) {
    const d = new Date(gridStart)
    d.setDate(gridStart.getDate() + i)
    const names = entries
      .filter((e) => {
        const s = dayStart(e.startDate)
        const en = dayStart(e.endDate ?? e.startDate)
        return s <= d && d <= en
      })
      .map((e) => `${e.player.firstName} ${e.player.lastName} (${availabilityReasonLabel(e.reason)})`)
    days.push({ date: d, names })
  }
  const peak = days.reduce((m, d) => (d.names.length > m ? d.names.length : m), 0)
  const peakDay = days.find((d) => d.names.length === peak && peak > 0)
  const todayKey = midnight.getTime()

  const weeksData: HeatWeek[] = []
  for (let i = 0; i < days.length; i += 7) {
    const week = days.slice(i, i + 7)
    weeksData.push({
      label: formatDate(week[0].date).slice(0, 6),
      days: week.map((d) => ({
        key: d.date.toISOString(),
        dom: d.date.getDate(),
        count: d.names.length,
        names: d.names,
        isToday: dayStart(d.date).getTime() === todayKey,
        label: formatDate(d.date),
      })),
    })
  }

  const upcoming = entries.filter((e) => !isPast(e.endDate ?? e.startDate))
  const past = entries.filter((e) => isPast(e.endDate ?? e.startDate)).reverse()
  const playerOpts = players.map((p) => ({ id: p.id, name: `${p.lastName} ${p.firstName}` }))

  const toRow = (e: (typeof entries)[number]): AvailTableRow => ({
    id: e.id,
    playerId: e.player.id,
    playerName: `${e.player.firstName} ${e.player.lastName}`,
    reason: e.reason,
    startDate: e.startDate.toISOString().slice(0, 10),
    endDate: e.endDate ? e.endDate.toISOString().slice(0, 10) : null,
    note: e.note,
    current: dayStart(e.startDate) <= midnight && midnight <= dayStart(e.endDate ?? e.startDate),
  })
  const upcomingRows = upcoming.map(toRow)
  const pastRows = past.map(toRow)

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="page-title">Abwesenheiten</h1>
        <div className="flex items-center gap-2">
          <Link href="/" className="text-xs text-ink-secondary hover:underline">← zum Kader</Link>
          {editable && <AvailabilityQuickAdd players={playerOpts} />}
        </div>
      </div>

      <p className="page-subtitle mb-5">Geplante Abwesenheiten wie Urlaub, Arbeit oder Schule.</p>

      {/* Heatmap: auf einen Blick sehen, wann mehrere fehlen */}
      <div className="card mb-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
          <h3 className="section-title mb-0">Überschneidungen</h3>
          <div className="flex items-center gap-3 text-[11px] text-ink-secondary">
            <span className="flex items-center gap-1"><span className="inline-block w-4 h-4 rounded bg-bg-secondary" /> 0</span>
            <span className="flex items-center gap-1"><span className="inline-block w-4 h-4 rounded bg-success-bg" /> 1</span>
            <span className="flex items-center gap-1"><span className="inline-block w-4 h-4 rounded bg-warn-bg" /> 2</span>
            <span className="flex items-center gap-1"><span className="inline-block w-4 h-4 rounded bg-danger-bg" /> 3+</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-1">
            <Link href={`?w=${weekOffset - WEEKS}`} className="btn text-xs">← {WEEKS} Wochen</Link>
            <Link href={`?w=${weekOffset + WEEKS}`} className="btn text-xs">{WEEKS} Wochen →</Link>
            {weekOffset !== 0 && <Link href="?w=0" className="btn text-xs">Heute</Link>}
          </div>
          <div className="text-xs text-ink-secondary">
            {formatDate(gridStart)} – {formatDate(gridEnd)}
          </div>
        </div>

        {peak >= 2 && peakDay ? (
          <p className="text-sm mb-3">
            Höchste Überschneidung: <span className="pill pill-danger">{peak} Spielerinnen</span> am{' '}
            <strong>{formatDate(peakDay.date)}</strong>.
          </p>
        ) : (
          <p className="text-sm text-ink-secondary mb-3">Aktuell keine Tage mit mehreren Abwesenheiten.</p>
        )}

        <AvailabilityHeatmap weeks={weeksData} />
        <p className="text-[11px] text-ink-tertiary mt-2">
          Zahl = Anzahl abwesender Spielerinnen an dem Tag. Mit der Maus über einen Tag: wer &amp; warum.
        </p>
      </div>

      <div className="card mb-4">
        <h3 className="section-title">Aktuell &amp; anstehend ({upcoming.length})</h3>
        {upcoming.length === 0 ? (
          <p className="text-sm text-ink-secondary py-2">Keine anstehenden Abwesenheiten.</p>
        ) : (
          <AvailabilityTable rows={upcomingRows} editable={editable} />
        )}
      </div>

      {past.length > 0 && (
        <div className="card">
          <h3 className="section-title">Vergangen ({past.length})</h3>
          <AvailabilityTable rows={pastRows} editable={editable} />
        </div>
      )}
    </div>
  )
}
