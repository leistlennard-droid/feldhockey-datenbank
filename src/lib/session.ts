import { cookies } from 'next/headers'
import { createHmac, timingSafeEqual as tse } from 'crypto'
import { AUTH_COOKIE, authPassword, authSecret } from '@/lib/auth'

export type Role = 'ADMIN' | 'COACH' | 'PHYSIO' | 'VIEWER'
export type Session = {
  uid: string
  name: string
  role: Role
  teams: string[] | '*' // '*' = alle Teams
  bootstrap?: boolean
}

type Payload = Session & { exp: number }

function b64url(buf: Buffer): string {
  return buf.toString('base64url')
}
function sig(body: string): string {
  return createHmac('sha256', authSecret()).update(body).digest('base64url')
}

export function signSession(s: Session, days = 30): string {
  const payload: Payload = { ...s, exp: Date.now() + days * 86_400_000 }
  const body = b64url(Buffer.from(JSON.stringify(payload)))
  return `${body}.${sig(body)}`
}

function verify(token: string): Payload | null {
  const dot = token.lastIndexOf('.')
  if (dot < 0) return null
  const body = token.slice(0, dot)
  const got = Buffer.from(token.slice(dot + 1))
  const exp = Buffer.from(sig(body))
  if (got.length !== exp.length || !tse(got, exp)) return null
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString()) as Payload
    if (p.exp && Date.now() > p.exp) return null
    return p
  } catch {
    return null
  }
}

// Aktuelle Session (Server). Ohne APP_PASSWORD (lokal) → synthetischer Admin,
// damit die App ohne Login-Konfiguration nutzbar bleibt.
export function getSession(): Session | null {
  if (!authPassword()) {
    return { uid: 'dev', name: 'Lokal', role: 'ADMIN', teams: '*' }
  }
  const raw = cookies().get(AUTH_COOKIE)?.value
  if (!raw) return null
  const p = verify(raw)
  if (!p) return null
  return { uid: p.uid, name: p.name, role: p.role, teams: p.teams, bootstrap: p.bootstrap }
}

export const isAdmin = (s: Session | null): boolean => !!s && s.role === 'ADMIN'
export const canEdit = (s: Session | null): boolean =>
  !!s && (s.role === 'ADMIN' || s.role === 'COACH' || s.role === 'PHYSIO')
// Medizinische Details (Diagnose, Ausfall-Notizen) nur für Physio/Admin.
export const canMedical = (s: Session | null): boolean =>
  !!s && (s.role === 'ADMIN' || s.role === 'PHYSIO')

// Darf die Session auf dieses Team zugreifen?
export function canAccessTeam(s: Session | null, teamId: string | null | undefined): boolean {
  if (!s) return false
  if (s.teams === '*') return true
  return !!teamId && s.teams.includes(teamId)
}
