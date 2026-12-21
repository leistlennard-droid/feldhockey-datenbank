import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { canEditArea } from '@/lib/permissions'
import { apiErrorMessage } from '@/lib/apiError'
import { denyPlayer } from '@/lib/access'

// Rang einer Spielerin für einen Ecken-Job setzen (1–3) oder entfernen (null).
const Schema = z.object({
  jobId: z.string().min(1),
  rank: z.union([z.literal(1), z.literal(2), z.literal(3)]).nullable(),
})

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  const denied = await denyPlayer(params.id)
  if (denied) return denied
  if (!(await canEditArea('WECHSELPLAN'))) {
    return NextResponse.json({ error: 'Keine Berechtigung für Ecken-Jobs.' }, { status: 403 })
  }
  try {
    const { jobId, rank } = Schema.parse(await req.json())
    const key = { playerId_jobId: { playerId: params.id, jobId } }
    if (rank == null) {
      await prisma.playerCornerRole.deleteMany({ where: { playerId: params.id, jobId } })
    } else {
      await prisma.playerCornerRole.upsert({
        where: key,
        create: { playerId: params.id, jobId, rank },
        update: { rank },
      })
    }
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
