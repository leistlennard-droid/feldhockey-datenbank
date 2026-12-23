import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { AUTH_COOKIE, authPassword, PLAYER_AREA_HEADER, readTokenEdge } from '@/lib/auth'

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

// Schützt die gesamte App, sobald APP_PASSWORD gesetzt ist.
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl
  // Persönliche Fragebogen-Links der Spieler: kein Login, der Token in der Adresse wird
  // in der Seite bzw. API geprüft. Der Kopf sagt dem Layout, dass hier kein Menü hingehört.
  if (pathname.startsWith('/f/') || pathname.startsWith('/api/f/')) {
    const headers = new Headers(req.headers)
    headers.set(PLAYER_AREA_HEADER, '1')
    return NextResponse.next({ request: { headers } })
  }

  const pw = authPassword()
  if (!pw) return NextResponse.next() // kein Passwort konfiguriert → offen (z.B. lokal)

  // Login-Flow, Cron (eigener CRON_SECRET-Schutz) & PWA-/statische Dateien durchlassen
  if (
    pathname === '/login' ||
    pathname === '/api/login' ||
    pathname === '/api/logout' ||
    pathname.startsWith('/api/cron/') ||
    pathname.startsWith('/_next') ||
    pathname === '/favicon.ico' ||
    pathname === '/sw.js' ||
    pathname === '/manifest.webmanifest' ||
    pathname === '/robots.txt' ||
    pathname === '/apple-touch-icon.png' ||
    pathname === '/icon-192.png' ||
    pathname === '/icon-512.png'
  ) {
    return NextResponse.next()
  }

  const cookie = req.cookies.get(AUTH_COOKIE)?.value
  const payload = await readTokenEdge(cookie)
  if (payload) {
    // "Nur-Lesen" (VIEWER): keine schreibenden API-Aufrufe
    if (
      payload.role === 'VIEWER' &&
      pathname.startsWith('/api/') &&
      MUTATING.has(req.method)
    ) {
      return NextResponse.json(
        { error: 'Nur-Lesen-Zugang: Änderungen nicht erlaubt.' },
        { status: 403 },
      )
    }
    return NextResponse.next()
  }

  // API → 401 JSON (damit fetch nicht auf HTML umgeleitet wird)
  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'Nicht angemeldet.' }, { status: 401 })
  }

  const url = req.nextUrl.clone()
  url.pathname = '/login'
  url.search = `?next=${encodeURIComponent(pathname + req.nextUrl.search)}`
  return NextResponse.redirect(url)
}

export const config = {
  // Middleware für alle Pfade außer Next-Interna
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
