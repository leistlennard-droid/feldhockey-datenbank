import { NextResponse } from 'next/server'
import { AUTH_COOKIE } from '@/lib/auth'

export const runtime = 'nodejs'

export async function GET(req: Request) {
  const url = new URL('/login', req.url)
  const res = NextResponse.redirect(url)
  res.cookies.set(AUTH_COOKIE, '', { path: '/', maxAge: 0 })
  return res
}
