import { NextResponse } from 'next/server'
import { z } from 'zod'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { apiErrorMessage } from '@/lib/apiError'
import { notifyByRoleTeam } from '@/lib/push'
import { playerTeamIds } from '@/lib/playerTeams'
import {
  addDays, berlinNow, CONSENT_VERSION, dayToDate, minutesBetween, sessionOpen, wellnessOpen,
} from '@/lib/survey'
import { deleteAnswerOps, expectedAt, findByToken, loadSessions, wellnessTeam, withdrawOps } from '@/lib/surveyData'
import { checkAnswer, isCustom, questionsFor, questionsToAgree, questionText, readExtra, type ExtraAnswer, type Question } from '@/lib/surveyQuestions'

export const runtime = 'nodejs'

// Schnittstelle des persönlichen Fragebogen-Links. Kein Login: der Token in der Adresse
// weist den Spieler aus und erlaubt nur dessen eigene Einträge.
const text = (n: number) => z.string().trim().max(n).nullable().transform((v) => v || null)

const Keys = z.array(z.string().max(1000)).max(200).default([])
const Answers = z.record(z.string().max(20), z.union([z.number(), z.boolean(), z.string().max(1000), z.null()]))

const Schema = z.discriminatedUnion('action', [
  // questions: Schlüssel der eigenen/umformulierten Fragen, die beim Zustimmen angezeigt wurden
  z.object({ action: z.literal('consent'), accept: z.boolean(), questions: Keys }),
  z.object({ action: z.literal('questions'), accept: z.boolean(), questions: Keys }),
  z.object({
    action: z.literal('wellness'),
    answers: Answers,
    // 'keep' = schon gemeldete Schmerzen unverändert lassen (Details werden nicht zurückgeschickt)
    pain: z.union([z.literal('keep'), z.null(), z.object({ region: text(80), note: text(500) })]),
  }),
  z.object({
    action: z.literal('session'),
    kind: z.enum(['unit', 'game']),
    id: z.string(),
    attended: z.boolean(),
    answers: Answers,
  }),
  z.object({ action: z.literal('delete'), type: z.enum(['wellness', 'session']), id: z.string() }),
  z.object({ action: z.literal('deleteAll') }),
  z.object({ action: z.literal('withdraw') }),
  z.object({ action: z.literal('push'), endpoint: z.string().url(), p256dh: z.string().min(1), auth: z.string().min(1) }),
])

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status })
const ok = () => NextResponse.json({ ok: true })

// Antworten auf die gestellten Fragen: Standardfragen in eigene Spalten, eigene Fragen mit
// Wortlaut in `extra`. Vertrauliche Antworten kennt die Seite nicht; ohne neue Angabe bleiben sie.
function readAnswers(questions: Question[], answers: Record<string, unknown>, before: unknown, game = false) {
  const data: Record<string, unknown> = {}
  const extra: ExtraAnswer[] = []
  for (const q of questions) {
    if (q.kind === 'pain') continue
    const r = checkAnswer(q, answers[q.id])
    if ('error' in r) return r
    const kept = r.value === null && q.medicalOnly ? readExtra(before).find((a) => a.id === q.id && a.medicalOnly) : undefined
    if (r.value === null && !kept && q.required) return { error: `Es fehlt noch eine Antwort: „${q.text}“` }
    if (!isCustom(q)) data[q.id] = r.value
    else if (kept) extra.push(kept)
    else if (r.value !== null) extra.push({ id: q.id, kind: q.kind, text: questionText(q, game), value: r.value, ...(q.medicalOnly ? { medicalOnly: true } : {}) })
  }
  return { data: { ...data, extra: extra.length ? (extra as Prisma.InputJsonValue) : Prisma.DbNull } }
}

export async function POST(req: Request, { params }: { params: { token: string } }) {
  try {
    const ctx = await findByToken(params.token)
    if (!ctx) return fail('Dieser Link ist nicht mehr gültig.', 404)
    const { access, player, teams, minor, status } = ctx
    const playerId = player.id
    const d = Schema.parse(await req.json())

    // Nur Schlüssel annehmen, die es gerade wirklich gibt
    const known = questionsToAgree(teams).map((q) => q.key)
    const current = (keys: string[]) => known.filter((k) => keys.includes(k))

    // Einwilligung und Löschen gehen immer, auch ohne laufende Teilnahme
    if (d.action === 'consent') {
      if (!d.accept) {
        await prisma.$transaction(withdrawOps(playerId))
        return ok()
      }
      await prisma.surveyAccess.update({
        where: { playerId },
        data: {
          consentAt: new Date(), consentVersion: CONSENT_VERSION, declinedAt: null,
          agreedQuestions: current(d.questions), declinedQuestions: [],
        },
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

    if (d.action === 'questions') {
      const keys = current(d.questions)
      const others = (list: string[]) => list.filter((k) => known.includes(k) && !keys.includes(k))
      await prisma.surveyAccess.update({
        where: { playerId },
        data: {
          agreedQuestions: [...others(access.agreedQuestions), ...(d.accept ? keys : [])],
          declinedQuestions: [...others(access.declinedQuestions), ...(d.accept ? [] : keys)],
        },
      })
      return ok()
    }

    if (d.action === 'push') {
      const data = { p256dh: d.p256dh, auth: d.auth, playerId }
      await prisma.pushSubscription.upsert({
        where: { endpoint: d.endpoint }, create: { endpoint: d.endpoint, ...data }, update: data,
      })
      return ok()
    }

    const now = berlinNow()
    if (d.action === 'wellness') {
      const team = wellnessTeam(player, teams, now.day)
      if (!team) return fail('Heute gibt es keinen Fragebogen zum Befinden.')
      if (!wellnessOpen(now.time)) return fail('Der Fragebogen war bis 18 Uhr offen.')
      const date = dayToDate(now.day)
      const before = await prisma.wellnessEntry.findUnique({ where: { playerId_date: { playerId, date } }, select: { hasPain: true, extra: true } })
      const questions = questionsFor(team.surveyQuestions, 'wellness', access, minor)
      const { pain } = d
      const read = readAnswers(questions, d.answers, before?.extra)
      if ('error' in read) return fail(read.error, 409)
      const values = read.data as Prisma.WellnessEntryUncheckedUpdateInput
      const painData =
        pain === 'keep' || !questions.some((q) => q.id === 'pain') ? {} : { hasPain: !!pain, painRegion: pain?.region ?? null, painNote: pain?.note ?? null }
      await prisma.wellnessEntry.upsert({
        where: { playerId_date: { playerId, date } },
        create: { playerId, date, ...(values as object), ...painData },
        update: { ...values, ...painData },
      })
      // Ohne Name und Details, weil der Text auf dem Sperrbildschirm steht
      if ('hasPain' in painData && painData.hasPain && !before?.hasPain) {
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
    const where = s.kind === 'unit' ? { playerId_unitId: { playerId, unitId: s.id } } : { playerId_lineupId: { playerId, lineupId: s.id } }
    let data: Prisma.SessionFeedbackUncheckedUpdateInput = {
      attended: false, rpe: null, quality: null, performance: null, comment: null, minutes: null, extra: Prisma.DbNull,
    }
    if (d.attended) {
      const before = await prisma.sessionFeedback.findUnique({ where, select: { extra: true } })
      const fixed = minutesBetween(s.startTime, s.endTime) // Dauer steht schon im Termin
      const questions = questionsFor(teams.find((t) => t.id === s.teamId)?.surveyQuestions, 'session', access, minor)
        .filter((q) => q.id !== 'minutes' || fixed == null)
      const read = readAnswers(questions, d.answers, before?.extra, s.kind === 'game')
      if ('error' in read) return fail(read.error, 409)
      data = { ...read.data, attended: true, ...(fixed != null ? { minutes: fixed } : {}) }
    }
    const date = dayToDate(s.day)
    const link = s.kind === 'unit' ? { unitId: s.id } : { lineupId: s.id }
    await prisma.sessionFeedback.upsert({ where, create: { playerId, date, ...link, ...(data as object) }, update: data })
    return ok()
  } catch (e: any) {
    return fail(apiErrorMessage(e))
  }
}
