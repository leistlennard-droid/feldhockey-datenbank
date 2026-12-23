import { prisma } from '@/lib/prisma'
import { addDays, berlinNow, dateToDay, dayLabel, dayToDate, fmt1, isoWeekday, loadOf, wellnessScore } from '@/lib/survey'
import { SurveyCharts } from '@/components/SurveyCharts'

const WEEKS = 8

// Verlauf der Fragebögen im Profil. Der Aufrufer prüft Mannschaft und Recht FRAGEBOGEN.
export async function PlayerSurveyCard({ playerId, medical }: { playerId: string; medical: boolean }) {
  const today = berlinNow().day
  const monday = addDays(today, 1 - isoWeekday(today))
  const from = addDays(monday, -7 * (WEEKS - 1))
  const where = { playerId, date: { gte: dayToDate(from) } }
  const [entries, feedbacks] = await Promise.all([
    prisma.wellnessEntry.findMany({ where, orderBy: { date: 'asc' } }),
    prisma.sessionFeedback.findMany({ where: { ...where, attended: true }, orderBy: { date: 'asc' } }),
  ])
  if (entries.length === 0 && feedbacks.length === 0) return null

  const weeks = Array.from({ length: WEEKS }, (_, i) => {
    const start = addDays(from, i * 7)
    const end = addDays(start, 7)
    const load = feedbacks
      .filter((f) => dateToDay(f.date) >= start && dateToDay(f.date) < end)
      .reduce((s, f) => s + (loadOf(f) ?? 0), 0)
    return { label: dayLabel(start).slice(4), load }
  })
  const pains = entries.filter((e) => e.hasPain).slice(-5).reverse()
  const last = entries[entries.length - 1]

  return (
    <div className="card mb-4">
      <h3 className="section-title mb-1">Befinden &amp; Belastung</h3>
      <p className="text-xs text-ink-secondary mb-4">
        Letzte {WEEKS} Wochen aus den Fragebögen.
        {last && ` Zuletzt ${fmt1(wellnessScore(last))} von 5 am ${dayLabel(dateToDay(last.date))}`}
      </p>
      <SurveyCharts wellness={entries.map((e) => ({ label: dayLabel(dateToDay(e.date)).slice(4), score: wellnessScore(e) }))} weeks={weeks} />
      {pains.length > 0 && (
        <div className="mt-4">
          <div className="text-xs font-medium mb-1">Schmerzmeldungen</div>
          <ul className="text-sm space-y-1">
            {pains.map((e) => (
              <li key={e.id}>
                <span className="text-ink-tertiary tabular-nums">{dayLabel(dateToDay(e.date))}</span>{' '}
                <span className="text-ink-secondary">
                  {medical ? [e.painRegion, e.painNote].filter(Boolean).join(': ') || 'ohne Angabe' : 'Einzelheiten nur für Physio und Admins'}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
