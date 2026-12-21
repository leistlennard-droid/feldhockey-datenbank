import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { getSession, isAdmin } from '@/lib/session'
import { hashPassword } from '@/lib/password'

export const runtime = 'nodejs'

const CreateSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1),
  role: z.enum(['ADMIN', 'COACH', 'PHYSIO', 'VIEWER']),
  allowedTeamIds: z.array(z.string()).default([]),
  password: z.string().min(6),
})

export async function GET() {
  if (!isAdmin(getSession())) {
    return NextResponse.json({ error: 'Kein Zugriff.' }, { status: 403 })
  }
  const users = await prisma.user.findMany({
    orderBy: [{ role: 'asc' }, { name: 'asc' }],
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      allowedTeamIds: true,
      isActive: true,
      lastLoginAt: true,
      passwordHash: true,
    },
  })
  return NextResponse.json(
    users.map((u) => ({ ...u, canLogin: !!u.passwordHash, passwordHash: undefined })),
  )
}

export async function POST(req: Request) {
  if (!isAdmin(getSession())) {
    return NextResponse.json({ error: 'Kein Zugriff.' }, { status: 403 })
  }
  try {
    const d = CreateSchema.parse(await req.json())
    const { hash, salt } = hashPassword(d.password)
    const created = await prisma.user.create({
      data: {
        email: d.email.trim().toLowerCase(),
        name: d.name,
        role: d.role,
        allowedTeamIds: d.role === 'ADMIN' ? [] : d.allowedTeamIds,
        passwordHash: hash,
        passwordSalt: salt,
        isActive: true,
      },
      select: { id: true },
    })
    return NextResponse.json(created, { status: 201 })
  } catch (e: any) {
    const msg = e?.code === 'P2002' ? 'E-Mail ist bereits vergeben.' : e.message
    return NextResponse.json({ error: msg }, { status: 400 })
  }
}
