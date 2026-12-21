import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { apiErrorMessage } from '@/lib/apiError'
import { denyTeamRecord } from '@/lib/access'

const PatchSchema = z.object({
  date: z.string().optional(),
  mode: z.enum(['FELD', 'FELD11', 'HALLE', 'FELD6']).optional(),
  formation: z.string().nullable().optional(),
  subTeam: z.string().nullable().optional(),
  colors: z.record(z.string(), z.string()).nullable().optional(),
  posOverrides: z.record(z.string(), z.string()).nullable().optional(),
  roles: z.record(z.string(), z.string()).nullable().optional(),
  opponent: z.string().nullable().optional(),
  notesOffense: z.string().nullable().optional(),
  notesDefense: z.string().nullable().optional(),
  notesGeneral: z.string().nullable().optional(),
  slots: z.array(z.string().nullable()).optional(),
  bench: z.array(z.string()).optional(),
  restore: z.boolean().optional(), // true = aus dem Papierkorb wiederherstellen
})

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const denied = await denyTeamRecord('lineup', params.id)
  if (denied) return denied
  try {
    const { restore, ...rest } = PatchSchema.parse(await req.json())
    const data: Record<string, unknown> = { ...rest }
    if (rest.date) data.date = new Date(rest.date)
    if (restore) data.deletedAt = null
    const updated = await prisma.lineup.update({ where: { id: params.id }, data })
    return NextResponse.json(updated)
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}

// Standard: in den Papierkorb (Soft-Delete). ?hard=true = endgültig löschen.
export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  const denied = await denyTeamRecord('lineup', params.id)
  if (denied) return denied
  try {
    const hard = new URL(req.url).searchParams.get('hard') === 'true'
    if (hard) {
      await prisma.lineup.delete({ where: { id: params.id } })
      return NextResponse.json({ ok: true, hard: true })
    }
    await prisma.lineup.update({
      where: { id: params.id },
      data: { deletedAt: new Date() },
    })
    return NextResponse.json({ ok: true, trashed: true })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
