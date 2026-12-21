import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getSession, canEdit } from '@/lib/session'

export const runtime = 'nodejs'

// Erwähnbare Personen (aktiver Trainerstab) für @-Autovervollständigung.
export async function GET() {
  if (!canEdit(getSession())) {
    return NextResponse.json({ error: 'Nur Trainerstab.' }, { status: 403 })
  }
  const users = await prisma.user.findMany({
    where: { isActive: true, role: { in: ['ADMIN', 'COACH', 'PHYSIO'] } },
    select: { id: true, name: true, role: true },
    orderBy: { name: 'asc' },
  })
  return NextResponse.json(users)
}
