import { z } from 'zod'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { addDays, berlinNow, dateToDay, dayToDate, isoWeekday, type TrainingTime } from '@/lib/survey'

// Feste Trainingszeiten je Mannschaft → Trainingseinheiten der nächsten zwei Wochen.
// Jede erzeugte Einheit trägt einen autoKey (Mannschaft, Datum, Zeit), damit nichts doppelt
// entsteht. Ein schon eingetragenes Training am selben Tag wird übernommen statt verdoppelt.

export const HORIZON_DAYS = 14

const Time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Bitte eine Uhrzeit wie 19:00 angeben.')
export const TimeSchema = Time
export const TrainingTimesSchema = z
  .array(z.object({ id: z.string().regex(/^[a-z0-9]{4,40}$/), weekday: z.number().int().min(1).max(7), start: Time, end: Time }))
  .max(14)
  .refine((l) => l.every((t) => t.end > t.start), 'Das Ende muss nach dem Beginn liegen.')
  .refine((l) => new Set(l.map((t) => t.id)).size === l.length, 'Doppelte Trainingszeit.')

export function readTimes(raw: unknown): TrainingTime[] {
  const r = TrainingTimesSchema.safeParse(raw)
  return r.success ? r.data : []
}

const keyOf = (teamId: string, day: string, id: string) => `auto_${teamId}_${day}_${id}`

export async function ensureUnits(teamId: string, times: TrainingTime[]): Promise<number> {
  if (times.length === 0) return 0
  const today = berlinNow().day
  const units = await prisma.trainingUnit.findMany({
    where: { teamId, date: { gte: dayToDate(today), lt: dayToDate(addDays(today, HORIZON_DAYS)) } },
    select: { id: true, date: true, autoKey: true, startTime: true, endTime: true },
    orderBy: [{ startTime: 'asc' }, { createdAt: 'asc' }],
  })
  const keys = new Set(units.map((u) => u.autoKey).filter(Boolean))
  const claimed = new Set<string>()
  const ops: Prisma.PrismaPromise<unknown>[] = []
  for (let i = 0; i < HORIZON_DAYS; i++) {
    const day = addDays(today, i)
    const slots = times.filter((t) => t.weekday === isoWeekday(day)).sort((a, b) => a.start.localeCompare(b.start))
    for (const t of slots) {
      const autoKey = keyOf(teamId, day, t.id)
      if (keys.has(autoKey)) continue
      const free = units.find((u) => !u.autoKey && !claimed.has(u.id) && dateToDay(u.date) === day)
      if (free) {
        claimed.add(free.id)
        ops.push(
          prisma.trainingUnit.update({
            where: { id: free.id },
            data: { autoKey, ...(free.startTime || free.endTime ? {} : { startTime: t.start, endTime: t.end }) },
          }),
        )
      } else {
        // upsert: läuft gleichzeitig ein zweiter Abgleich, entsteht trotzdem nur ein Termin
        ops.push(
          prisma.trainingUnit.upsert({
            where: { id: autoKey },
            create: { id: autoKey, teamId, date: dayToDate(day), startTime: t.start, endTime: t.end, autoKey },
            update: {},
          }),
        )
      }
    }
  }
  if (ops.length) await prisma.$transaction(ops)
  return ops.length
}

// Zeiten geändert: künftige Termine nachziehen. Entfernte Zeiten löschen nur Termine,
// an denen noch nichts eingetragen wurde.
export async function syncUnits(teamId: string, before: TrainingTime[], after: TrainingTime[]) {
  const today = berlinNow().day
  const future = { teamId, date: { gte: dayToDate(today) } }
  for (const old of before) {
    const now = after.find((t) => t.id === old.id)
    const mine = { ...future, autoKey: { startsWith: `auto_${teamId}_`, endsWith: `_${old.id}` } }
    if (!now || now.weekday !== old.weekday) {
      await prisma.trainingUnit.deleteMany({
        where: { ...mine, seasonPlanId: null, focus: null, content: null, notes: null, sessionFeedbacks: { none: {} } },
      })
      // Übrige (mit Inhalt) bleiben als normale Termine stehen
      await prisma.trainingUnit.updateMany({ where: mine, data: { autoKey: null } })
    } else if (now.start !== old.start || now.end !== old.end) {
      await prisma.trainingUnit.updateMany({
        where: { ...mine, startTime: old.start, endTime: old.end },
        data: { startTime: now.start, endTime: now.end },
      })
    }
  }
  await ensureUnits(teamId, after)
}

export async function ensureAllUnits(): Promise<number> {
  const teams = await prisma.team.findMany({
    where: { archived: false, kind: 'PLAYERS' },
    select: { id: true, trainingTimes: true },
  })
  let n = 0
  for (const t of teams) n += await ensureUnits(t.id, readTimes(t.trainingTimes))
  return n
}

// Wird im Saisonplan an einem Tag eine Einheit angelegt, für die es schon einen leeren
// Termin aus den Trainingszeiten gibt, soll dieser gefüllt werden statt doppelt zu stehen.
export async function findEmptyAutoUnit(teamId: string | null, date: Date): Promise<string | null> {
  if (!teamId) return null
  const u = await prisma.trainingUnit.findFirst({
    where: { teamId, date: dayToDate(dateToDay(date)), autoKey: { not: null }, seasonPlanId: null, focus: null, content: null, cancelled: false },
    orderBy: { startTime: 'asc' },
    select: { id: true },
  })
  return u?.id ?? null
}
