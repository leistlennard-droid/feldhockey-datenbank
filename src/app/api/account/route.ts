import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { getSession } from '@/lib/session'
import { hashPassword, verifyPassword } from '@/lib/password'

export const runtime = 'nodejs'

const Schema = z.object({
  currentPassword: z.string().min(1),
  email: z.string().email().optional(),
  newPassword: z.string().min(6).optional(),
})

export async function PATCH(req: Request) {
  const s = getSession()
  if (!s) return NextResponse.json({ error: 'Nicht angemeldet.' }, { status: 401 })
  if (s.uid === 'bootstrap' || s.uid === 'dev') {
    return NextResponse.json(
      { error: 'Notfall-Admin: hier werden keine Zugangsdaten gespeichert. Bitte einen persönlichen Benutzer anlegen/verwenden.' },
      { status: 400 },
    )
  }
  try {
    const d = Schema.parse(await req.json())
    const user = await prisma.user.findUnique({ where: { id: s.uid } })
    if (!user) return NextResponse.json({ error: 'Benutzer nicht gefunden.' }, { status: 404 })
    if (!verifyPassword(d.currentPassword, user.passwordHash, user.passwordSalt)) {
      return NextResponse.json({ error: 'Aktuelles Passwort ist falsch.' }, { status: 401 })
    }
    const data: Record<string, unknown> = {}
    if (d.email && d.email.trim().toLowerCase() !== user.email) {
      data.email = d.email.trim().toLowerCase()
    }
    if (d.newPassword) {
      const { hash, salt } = hashPassword(d.newPassword)
      data.passwordHash = hash
      data.passwordSalt = salt
    }
    if (Object.keys(data).length === 0) {
      return NextResponse.json({ error: 'Nichts zu ändern.' }, { status: 400 })
    }
    await prisma.user.update({ where: { id: user.id }, data })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    const msg = e?.code === 'P2002' ? 'E-Mail ist bereits vergeben.' : e.message
    return NextResponse.json({ error: msg }, { status: 400 })
  }
}
