import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { AUTH_COOKIE, authPassword } from '@/lib/auth'
import { signSession, type Role } from '@/lib/session'
import { verifyPassword } from '@/lib/password'

export const runtime = 'nodejs'

const WINDOW_MS = 15 * 60_000
const MAX_FAILS = 8
const LOCK_MS = 15 * 60_000

function clientIp(req: Request): string {
  const xff = req.headers.get('x-forwarded-for') ?? ''
  return xff.split(',')[0].trim() || req.headers.get('x-real-ip') || 'unknown'
}

export async function POST(req: Request) {
  const pw = authPassword()
  if (!pw) {
    return NextResponse.json(
      { error: 'Kein Passwort konfiguriert (APP_PASSWORD fehlt).' },
      { status: 400 },
    )
  }

  const ip = clientIp(req)
  const now = new Date()

  let rec: { fails: number; firstFailAt: Date; lockedUntil: Date | null } | null = null
  try {
    rec = await prisma.loginThrottle.findUnique({ where: { ip } })
  } catch {}
  if (rec?.lockedUntil && rec.lockedUntil > now) {
    const mins = Math.ceil((rec.lockedUntil.getTime() - now.getTime()) / 60000)
    return NextResponse.json(
      { error: `Zu viele Fehlversuche. Bitte in ca. ${mins} Min. erneut versuchen.` },
      { status: 429 },
    )
  }

  let body: any = {}
  try {
    body = await req.json()
  } catch {}
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
  const given = typeof body?.password === 'string' ? body.password : ''

  // Session ermitteln: Benutzer (E-Mail) ODER Bootstrap-Admin (APP_PASSWORD ohne E-Mail)
  let session:
    | { uid: string; name: string; role: Role; teams: string[] | '*'; bootstrap?: boolean }
    | null = null

  if (email) {
    try {
      const user = await prisma.user.findUnique({ where: { email } })
      if (
        user &&
        user.isActive &&
        verifyPassword(given, user.passwordHash, user.passwordSalt)
      ) {
        session = {
          uid: user.id,
          name: user.name,
          role: user.role as Role,
          teams: user.allowedTeamIds.length ? user.allowedTeamIds : '*',
        }
        prisma.user
          .update({ where: { id: user.id }, data: { lastLoginAt: now } })
          .catch(() => {})
      }
    } catch {}
  } else if (given && given === pw) {
    // Notfall-/Bootstrap-Admin
    session = { uid: 'bootstrap', name: 'Admin', role: 'ADMIN', teams: '*', bootstrap: true }
  }

  if (!session) {
    await new Promise((r) => setTimeout(r, 600))
    try {
      const withinWindow =
        rec && now.getTime() - new Date(rec.firstFailAt).getTime() <= WINDOW_MS
      const fails = withinWindow ? rec!.fails + 1 : 1
      const lockedUntil = fails >= MAX_FAILS ? new Date(now.getTime() + LOCK_MS) : null
      await prisma.loginThrottle.upsert({
        where: { ip },
        create: { ip, fails, firstFailAt: now, lockedUntil },
        update: { fails, firstFailAt: withinWindow ? undefined : now, lockedUntil },
      })
      if (lockedUntil) {
        return NextResponse.json(
          { error: 'Zu viele Fehlversuche. Zugang für 15 Min. gesperrt.' },
          { status: 429 },
        )
      }
    } catch {}
    return NextResponse.json(
      { error: email ? 'E-Mail oder Passwort falsch.' : 'Falsches Passwort.' },
      { status: 401 },
    )
  }

  try {
    await prisma.loginThrottle.deleteMany({ where: { ip } })
  } catch {}

  const res = NextResponse.json({ ok: true, role: session.role, name: session.name })
  res.cookies.set(AUTH_COOKIE, signSession(session), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  })
  return res
}
