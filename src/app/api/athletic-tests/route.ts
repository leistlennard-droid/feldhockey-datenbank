import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { ATHLETIC_BETTER, bestAttempt, attemptsNote } from '@/lib/labels'
import { apiErrorMessage } from '@/lib/apiError'
import { denyPlayer, allowedViaPlayerWhere } from '@/lib/access'

const TestSchema = z.object({
  playerId: z.string(),
  testedAt: z.string(),
  testType: z.string(),
  value: z.number(),
  value2: z.number().optional().nullable(), // 2. Versuch (optional)
  unit: z.string(),
  condition: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
})

export async function GET(req: Request) {
  const url = new URL(req.url)
  const playerId = url.searchParams.get('playerId')
  const testType = url.searchParams.get('testType')
  const where: any = { ...allowedViaPlayerWhere() }
  if (playerId) where.playerId = playerId
  if (testType) where.testType = testType
  const tests = await prisma.athleticTest.findMany({
    where,
    orderBy: { testedAt: 'desc' },
    include: { player: { select: { firstName: true, lastName: true, position: true } } },
  })
  return NextResponse.json(tests)
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const { value2, ...data } = TestSchema.parse(body)
    const denied = await denyPlayer(data.playerId)
    if (denied) return denied
    const player = await prisma.player.findUnique({
      where: { id: data.playerId },
      select: { teamId: true },
    })
    const attempts = [data.value, value2 ?? undefined]
    const better = ATHLETIC_BETTER[data.testType] ?? 'lower'
    const best = bestAttempt(attempts, better) ?? data.value
    const note = data.notes ?? attemptsNote(attempts)
    const created = await prisma.athleticTest.create({
      data: {
        ...data,
        value: best,
        notes: note,
        testedAt: new Date(data.testedAt),
        testType: data.testType as any,
        teamId: player?.teamId ?? null,
      },
    })
    return NextResponse.json(created, { status: 201 })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
