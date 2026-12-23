import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { apiErrorMessage } from '@/lib/apiError'
import { notifyByRoleTeam } from '@/lib/push'
import { playerTeamIds } from '@/lib/playerTeams'
import {
  addDays, berlinNow, CONSENT_VERSION, dayToDate, minutesBetween, sessionOpen, wellnessOpen,
} from '@/lib/survey'
import { deleteAnswerOps, expectedAt, findByToken, loadSessions, wellnessDue, withdrawOps } from '@/lib/surveyData'

export const runtime = 'nodejs'

// Schnittstelle des persönlichen Fragebogen-Links. Kein Login: der Token in der Adresse
// weist den Spieler aus und erlaubt nur dessen eigene Einträge.
const s5 = z.number().int().min(1).max(5)
const text = (n: number) => z.string().trim().max(n).nullable().transform((v) => v || null)

const Schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('consent'), accept: z.boolean() }),
  z.object({
    action: z.literal('wellness'),
    sleep: s5, fatigue: s5, soreness: s5, stress: s5, mood: s5,
    sleepHours: z.number().min(0).max(16).nullable(),
    // 'keep' = schon gemeldete Schmerzen unverändert lassen (Details werden nicht zurückgeschickt)
    pain: z.union([z.literal('keep'), z.null(), z.object({ region: text(80), note: text(500) })]),
  }),
  z.object({
    action: z.literal('session'),
    kind: z.enum(['unit', 'game']),
    id: z.string(),
    attended: z.boolean(),
    rpe: z.number().int().min(0).max(10).nullable(),
    quality: s5.nullable(),
    performance: s5.nullable(),
    minutes: z.number().int().min(0).max(300).nullable(),
    comment: text(1000),
  }),
  z.object({ action: z.literal('delete'), type: z.enum(['wellness', 'session']), id: z.string() }),
  z.object({ action: z.literal('deleteAll') }),
  z.object({ action: z.literal('withdraw') }),
  z.object({ action: z.literal('push'), endpoint: z.string().url(), p256dh: z.string().min(1), auth: z.string().min(1) }),
])

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status })
const ok = () => NextResponse.json({ ok: true })

export async function POST(req: Request, { params }: { params: { token: string } }) {
  try {
    const ctx = await findByToken(params.token)
    if (!ctx) return fail('Dieser Link ist nicht mehr gültig.', 404)
    const { player, teams, status } = ctx
    const playerId = player.id
    const d = Schema.parse(await req.json())

    // Einwilligung und Löschen gehen immer, auch ohne laufende Teilnahme
    if (d.action === 'consent') {
      if (!d.accept) {
        await prisma.$transaction(withdrawOps(playerId))
        return ok()
      }
      await prisma.surveyAccess.update({
        where: { playerId },
        data: { consentAt: new Date(), consentVersion: CONSENT_VERSION, declinedAt: null },
      })
      return ok()
    }
    if (d.action === 'withdraw') {
      await prisma.$transaction(withdrawOps(playerId))
      return ok()
    }
    if (d.action === 'deleteAll') {
      await prisma.$transaction(deleteAnswerOps(playerId))
      return ok()
    }
    if (d.action === 'delete') {
      const where = { id: d.id, playerId }
      const { count } = d.type === 'wellness'
        ? await prisma.wellnessEntry.deleteMany({ where })
        : await prisma.sessionFeedback.deleteMany({ where })
      return count ? ok() : fail('Eintrag nicht gefunden.', 404)
    }

    if (status !== 'ACTIVE') return fail('Es fehlt noch eine Einwilligung.', 403)

    if (d.action === 'push') {
      const data = { p256dh: d.p256dh, auth: d.auth, playerId }
      await prisma.pushSubscription.upsert({
        where: { endpoint: d.endpoint }, create: { endpoint: d.endpoint, ...data }, update: data,
      })
      return ok()
    }

    const now = berlinNow()
    if (d.action === 'wellness') {
      if (!wellnessDue(teams, now.day)) return fail('Heute gibt es keinen Fragebogen zum Befinden.')
      if (!wellnessOpen(now.time)) return fail('Der Fragebogen war bis 18 Uhr offen.')
      const { action: _a, pain, ...values } = d
      const date = dayToDate(now.day)
      const before = await prisma.wellnessEntry.findUnique({ where: { playerId_date: { playerId, date } }, select: { hasPain: true } })
      const painData =
        pain === 'keep' ? {} : { hasPain: !!pain, painRegion: pain?.region ?? null, painNote: pain?.note ?? null }
      await prisma.wellnessEntry.upsert({
        where: { playerId_date: { playerId, date } },
        create: { playerId, date, ...values, ...painData },
        update: { ...values, ...painData },
      })
      // Ohne Name und Details, weil der Text auf dem Sperrbildschirm steht
      if (pain && pain !== 'keep' && !before?.hasPain) {
        await notifyByRoleTeam(['PHYSIO'], playerTeamIds(player), {
          title: 'Neue Schmerzmeldung',
          body: 'Ein Spieler hat Schmerzen angegeben. Details im Hub.',
          url: `/players/${playerId}?tab=gesundheit`,
          tag: `pain-${playerId}`,
        })
      }
      return ok()
    }

    const sessions = await loadSessions(teams, addDays(now.day, -1), now.day)
    const s = sessions.find((x) => x.kind === d.kind && x.id === d.id)
    if (!s || !s.active || !expectedAt(player, s)) return fail('Für diesen Termin gibt es keinen Fragebogen.', 404)
    if (!sessionOpen(s, now)) return fail('Dieser Fragebogen ist gerade nicht offen.')
    if (d.attended && (d.rpe == null || d.quality == null || d.performance == null)) {
      return fail('Bitte alle drei Fragen beantworten.')
    }
    const data = d.attended
      ? {
          attended: true, rpe: d.rpe, quality: d.quality, performance: d.performance, comment: d.comment,
          minutes: minutesBetween(s.startTime, s.endTime) ?? d.minutes,
        }
      : { attended: false, rpe: null, quality: null, performance: null, comment: null, minutes: null }
    const date = dayToDate(s.day)
    if (s.kind === 'unit') {
      await prisma.sessionFeedback.upsert({
        where: { playerId_unitId: { playerId, unitId: s.id } },
        create: { playerId, unitId: s.id, date, ...data }, update: data,
      })
    } else {
      await prisma.sessionFeedback.upsert({
        where: { playerId_lineupId: { playerId, lineupId: s.id } },
        create: { playerId, lineupId: s.id, date, ...data }, update: data,
      })
    }
    return ok()
  } catch (e: any) {
    return fail(apiErrorMessage(e))
  }
}
