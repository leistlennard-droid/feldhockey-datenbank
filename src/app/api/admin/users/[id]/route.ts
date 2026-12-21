import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { getSession, isAdmin } from '@/lib/session'
import { hashPassword } from '@/lib/password'

export const runtime = 'nodejs'

const PatchSchema = z.object({
  email: z.string().email().optional(),
  name: z.string().min(1).optional(),
  role: z.enum(['ADMIN', 'COACH', 'PHYSIO', 'VIEWER']).optional(),
  allowedTeamIds: z.array(z.string()).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(6).optional(),
})

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  if (!isAdmin(getSession())) {
    return NextResponse.json({ error: 'Kein Zugriff.' }, { status: 403 })
  }
  try {
    const d = PatchSchema.parse(await req.json())
    const data: Record<string, unknown> = {}
    if (d.email !== undefined) data.email = d.email.trim().toLowerCase()
    if (d.name !== undefined) data.name = d.name
    if (d.role !== undefined) {
      data.role = d.role
      if (d.role === 'ADMIN') data.allowedTeamIds = []
    }
    if (d.allowedTeamIds !== undefined && data.allowedTeamIds === undefined) {
      data.allowedTeamIds = d.allowedTeamIds
    }
    if (d.isActive !== undefined) data.isActive = d.isActive
    if (d.password) {
      const { hash, salt } = hashPassword(d.password)
      data.passwordHash = hash
      data.passwordSalt = salt
    }
    const updated = await prisma.user.update({
      where: { id: params.id },
      data,
      select: { id: true },
    })
    return NextResponse.json(updated)
  } catch (e: any) {
    const msg = e?.code === 'P2002' ? 'E-Mail ist bereits vergeben.' : e.message
    return NextResponse.json({ error: msg }, { status: 400 })
  }
}

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  const s = getSession()
  if (!isAdmin(s)) {
    return NextResponse.json({ error: 'Kein Zugriff.' }, { status: 403 })
  }
  if (s?.uid === params.id) {
    return NextResponse.json({ error: 'Eigenen Account nicht löschen.' }, { status: 400 })
  }
  try {
    await prisma.user.delete({ where: { id: params.id } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json(
      { error: 'Löschen nicht möglich (verknüpfte Daten). Stattdessen deaktivieren.' },
      { status: 400 },
    )
  }
}
