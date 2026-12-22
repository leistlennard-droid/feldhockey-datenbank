import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { getSession, isAdmin } from '@/lib/session'
import { apiErrorMessage } from '@/lib/apiError'

const Schema = z.object({ mutedTeamIds: z.array(z.string()).max(500) })

// Eigene Geburtstagserinnerung: abgewählte Mannschaften speichern (nur Admins)
export async function PATCH(req: Request) {
  const s = getSession()
  if (!s) return NextResponse.json({ error: 'Nicht angemeldet.' }, { status: 401 })
  if (!isAdmin(s)) return NextResponse.json({ error: 'Nur für Admins.' }, { status: 403 })
  try {
    const d = Schema.parse(await req.json())
    const { count } = await prisma.user.updateMany({
      where: { id: s.uid },
      data: { birthdayMutedTeamIds: Array.from(new Set(d.mutedTeamIds)) },
    })
    if (count === 0) return NextResponse.json({ error: 'Benutzer nicht gefunden.' }, { status: 404 })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
