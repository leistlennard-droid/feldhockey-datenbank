import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { canEditArea } from '@/lib/permissions'
import { apiErrorMessage } from '@/lib/apiError'
import { denyPlayer, allowedViaPlayerWhere } from '@/lib/access'

const NO_EDIT = NextResponse.json({ error: 'Keine Berechtigung.' }, { status: 403 })

const Schema = z.object({
  playerId: z.string().min(1),
  reason: z.enum(['URLAUB', 'LK_FAHRT', 'ARBEIT', 'SCHULE', 'SONSTIGES']),
  startDate: z.string(),
  endDate: z.string().nullable().optional(),
  note: z.string().nullable().optional(),
})

export async function GET(req: Request) {
  const playerId = new URL(req.url).searchParams.get('playerId')
  const items = await prisma.availability.findMany({
    where: { ...allowedViaPlayerWhere(), ...(playerId ? { playerId } : {}) },
    orderBy: { startDate: 'desc' },
  })
  return NextResponse.json(items)
}

export async function POST(req: Request) {
  if (!(await canEditArea('KADER'))) return NO_EDIT
  try {
    const d = Schema.parse(await req.json())
    const denied = await denyPlayer(d.playerId)
    if (denied) return denied
    const created = await prisma.availability.create({
      data: {
        playerId: d.playerId,
        reason: d.reason,
        startDate: new Date(d.startDate),
        endDate: d.endDate ? new Date(d.endDate) : null,
        note: d.note ?? null,
      },
    })
    return NextResponse.json(created, { status: 201 })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
