import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { apiErrorMessage } from '@/lib/apiError'
import { denyTeam } from '@/lib/access'

const Schema = z.object({
  teamId: z.string().nullable().optional(),
  date: z.string(),
  mode: z.enum(['FELD', 'FELD11', 'HALLE', 'FELD6']).default('FELD'),
  formation: z.string().nullable().optional(),
  subTeam: z.string().nullable().optional(),
  colors: z.record(z.string(), z.string()).nullable().optional(),
  posOverrides: z.record(z.string(), z.string()).nullable().optional(),
  roles: z.record(z.string(), z.string()).nullable().optional(),
  opponent: z.string().nullable().optional(),
  notesOffense: z.string().nullable().optional(),
  notesDefense: z.string().nullable().optional(),
  notesGeneral: z.string().nullable().optional(),
  slots: z.array(z.string().nullable()),
  bench: z.array(z.string()),
})

export async function POST(req: Request) {
  try {
    const d = Schema.parse(await req.json())
    const denied = d.teamId ? denyTeam(d.teamId) : null
    if (denied) return denied
    const created = await prisma.lineup.create({
      data: {
        teamId: d.teamId ?? null,
        date: new Date(d.date),
        mode: d.mode,
        formation: d.formation ?? null,
        subTeam: d.subTeam ?? null,
        colors: d.colors ?? {},
        posOverrides: d.posOverrides ?? {},
        roles: d.roles ?? {},
        opponent: d.opponent ?? null,
        notesOffense: d.notesOffense ?? null,
        notesDefense: d.notesDefense ?? null,
        notesGeneral: d.notesGeneral ?? null,
        slots: d.slots,
        bench: d.bench,
      },
    })
    return NextResponse.json(created, { status: 201 })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
