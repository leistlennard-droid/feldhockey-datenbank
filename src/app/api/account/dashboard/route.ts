import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import { Prisma } from '@prisma/client'
import { getSession } from '@/lib/session'
import { DASH_COOKIE, normalizeLayout, roleTemplate } from '@/lib/dashboard'
import { apiErrorMessage } from '@/lib/apiError'

const Schema = z.object({
  order: z.array(z.string()).max(50).optional(),
  hidden: z.array(z.string()).max(50).optional(),
  reset: z.boolean().optional(),
})

// Eigenes Dashboard speichern (Reihenfolge + ausgeblendete Bausteine)
export async function PATCH(req: Request) {
  const s = getSession()
  if (!s) return NextResponse.json({ error: 'Nicht angemeldet.' }, { status: 401 })
  try {
    const d = Schema.parse(await req.json())
    const layout = d.reset ? roleTemplate(s.role) : normalizeLayout({ order: d.order, hidden: d.hidden }, s.role)
    const user = await prisma.user.findUnique({ where: { id: s.uid }, select: { id: true } }).catch(() => null)
    const res = NextResponse.json(layout)
    if (user) {
      await prisma.user.update({
        where: { id: user.id },
        data: { dashboardLayout: d.reset ? Prisma.DbNull : layout },
      })
    } else if (d.reset) {
      res.cookies.delete(DASH_COOKIE)
    } else {
      res.cookies.set(DASH_COOKIE, JSON.stringify(layout), { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })
    }
    return res
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
