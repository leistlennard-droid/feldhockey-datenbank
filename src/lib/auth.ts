// Zugriffsschutz & Session-Token.
// auth.ts ist Edge-sicher (nur Web-Crypto) — wird von der Middleware genutzt.
// Signieren/Node-Verify passiert in session.ts (Node), Passwörter in password.ts.

export const AUTH_COOKIE = 'hph_auth'
export const PLAYER_AREA_HEADER = 'x-player-area'

export function authPassword(): string | null {
  const p = process.env.APP_PASSWORD
  return p && p.length > 0 ? p : null
}

// Geheimnis für die Token-Signatur (stabil; APP_PASSWORD als Fallback).
export function authSecret(): string {
  return process.env.AUTH_SECRET || process.env.APP_PASSWORD || 'hph-dev-secret'
}

function bytesToB64Url(bytes: Uint8Array): string {
  let s = ''
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i])
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

async function hmacB64Url(data: string, secret: string): Promise<string> {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(data))
  return bytesToB64Url(new Uint8Array(sig))
}

export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let out = 0
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return out === 0
}

// Edge-Verify (Middleware): liefert das Payload zurück (oder null bei ungültig).
export async function readTokenEdge(
  token: string | undefined,
): Promise<{ role?: string; teams?: string[] | '*' } | null> {
  if (!token) return null
  const dot = token.lastIndexOf('.')
  if (dot < 0) return null
  const body = token.slice(0, dot)
  const sig = token.slice(dot + 1)
  const expected = await hmacB64Url(body, authSecret())
  if (!timingSafeEqual(sig, expected)) return null
  try {
    const json = atob(body.replace(/-/g, '+').replace(/_/g, '/'))
    const p = JSON.parse(json)
    if (p.exp && Date.now() > p.exp) return null
    return p
  } catch {
    return null
  }
}

export async function verifyTokenEdge(token: string | undefined): Promise<boolean> {
  return (await readTokenEdge(token)) !== null
}
