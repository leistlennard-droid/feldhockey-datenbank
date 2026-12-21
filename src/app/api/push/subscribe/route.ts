import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { getSession } from '@/lib/session'
import { apiErrorMessage } from '@/lib/apiError'

export const runtime = 'nodejs'

const Schema = z.object({
  endpoint: z.string().url(),
  p256dh: z.string().min(1),
  auth: z.string().min(1),
})

export async function POST(req: Request) {
  try {
    const d = Schema.parse(await req.json())
    const s = getSession()
    // echten Benutzer für Team-gefilterte Push merken; Bootstrap/Dev = alle Teams
    const userId = s && s.uid !== 'bootstrap' && s.uid !== 'dev' ? s.uid : null
    await prisma.pushSubscription.upsert({
      where: { endpoint: d.endpoint },
      create: { ...d, userId },
      update: { p256dh: d.p256dh, auth: d.auth, userId },
    })
    return NextResponse.json({ ok: true }, { status: 201 })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
