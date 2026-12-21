import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { apiErrorMessage } from '@/lib/apiError'
import {
  ATHLETIC_TEST_TYPES,
  ATHLETIC_UNITS,
  ATHLETIC_BETTER,
  bestAttempt,
  attemptsNote,
} from '@/lib/labels'
import { denyTeam } from '@/lib/access'

const SessionSchema = z.object({
  teamId: z.string().nullable().optional(),
  date: z.string(),
  location: z.string().nullable().optional(),
  condition: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  entries: z.array(
    z.object({
      playerId: z.string().min(1),
      // pro Test 1–2 Versuche (Zahl oder Array); der bessere zählt
      values: z.record(z.string(), z.union([z.number(), z.array(z.number())])),
    }),
  ),
})

export async function POST(req: Request) {
  try {
    const d = SessionSchema.parse(await req.json())
    const denied = d.teamId ? denyTeam(d.teamId) : null
    if (denied) return denied
    const testedAt = new Date(d.date)

    const rows: {
      playerId: string
      testType: any
      value: number
      unit: string
      testedAt: Date
      condition: string | null
      notes: string | null
    }[] = []
    for (const e of d.entries) {
      for (const [type, raw] of Object.entries(e.values)) {
        if (!ATHLETIC_TEST_TYPES.includes(type)) continue
        const attempts = (Array.isArray(raw) ? raw : [raw]).filter(
          (v) => typeof v === 'number' && Number.isFinite(v),
        )
        const best = bestAttempt(attempts, ATHLETIC_BETTER[type] ?? 'lower')
        if (best == null) continue
        rows.push({
          playerId: e.playerId,
          testType: type,
          value: best,
          unit: ATHLETIC_UNITS[type] ?? '',
          testedAt,
          condition: d.condition ?? null,
          notes: attemptsNote(attempts),
        })
      }
    }

    if (rows.length === 0) {
      return NextResponse.json({ error: 'Keine Werte eingegeben.' }, { status: 400 })
    }

    const session = await prisma.testSession.create({
      data: {
        teamId: d.teamId ?? null,
        date: testedAt,
        location: d.location ?? null,
        condition: d.condition ?? null,
        notes: d.notes ?? null,
      },
    })

    await prisma.athleticTest.createMany({
      data: rows.map((r) => ({ ...r, sessionId: session.id, teamId: d.teamId ?? null })),
    })

    return NextResponse.json({ sessionId: session.id, created: rows.length }, { status: 201 })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
