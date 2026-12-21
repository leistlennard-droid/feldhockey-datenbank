import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { apiErrorMessage } from '@/lib/apiError'
import { denyPlayerRecord } from '@/lib/access'

const PatchSchema = z.object({
  date: z.string().optional(),
  topic: z.enum(['SEASON_REVIEW', 'GAME_ANALYSIS', 'PERSONAL', 'INJURY', 'CAREER', 'TEAM_DYNAMICS', 'PERFORMANCE', 'OTHER']).optional(),
  mood: z.enum(['POSITIVE', 'NEUTRAL', 'TENSE', 'CRITICAL']).optional(),
  tags: z.array(z.string()).optional(),
  summary: z.string().min(1).optional(),
  notes: z.string().nullable().optional(),
  agreements: z.string().nullable().optional(),
  confidential: z.boolean().optional(),
})

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const denied = await denyPlayerRecord('conversation', params.id)
  if (denied) return denied
  try {
    const d = PatchSchema.parse(await req.json())
    const data: Record<string, unknown> = { ...d }
    if (d.date) data.date = new Date(d.date)
    const updated = await prisma.conversation.update({ where: { id: params.id }, data })
    return NextResponse.json(updated)
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  const denied = await denyPlayerRecord('conversation', params.id)
  if (denied) return denied
  try {
    await prisma.conversation.delete({ where: { id: params.id } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
