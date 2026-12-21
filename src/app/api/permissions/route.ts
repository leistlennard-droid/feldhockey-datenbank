import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { getSession, isAdmin } from '@/lib/session'
import { loadPermMatrix, AREA_KEYS, CONFIGURABLE_ROLES } from '@/lib/permissions'
import { apiErrorMessage } from '@/lib/apiError'

const NO_ADMIN = NextResponse.json({ error: 'Nur Admin.' }, { status: 403 })

const PutSchema = z.object({
  entries: z.array(
    z.object({
      role: z.enum(['COACH', 'PHYSIO', 'VIEWER', 'ATHLETIC']),
      area: z.string(),
      canView: z.boolean(),
      canEdit: z.boolean(),
    }),
  ),
})

export async function GET() {
  if (!isAdmin(getSession())) return NO_ADMIN
  const matrix = await loadPermMatrix()
  return NextResponse.json(matrix)
}

export async function PUT(req: Request) {
  if (!isAdmin(getSession())) return NO_ADMIN
  try {
    const { entries } = PutSchema.parse(await req.json())
    const roleKeys = CONFIGURABLE_ROLES.map((r) => r.role)
    const valid = entries.filter(
      (e) => roleKeys.includes(e.role as any) && AREA_KEYS.includes(e.area as any),
    )
    await prisma.$transaction(
      valid.map((e) =>
        prisma.rolePermission.upsert({
          where: { role_area: { role: e.role, area: e.area } },
          create: { role: e.role, area: e.area, canView: e.canView, canEdit: e.canEdit },
          update: { canView: e.canView, canEdit: e.canEdit },
        }),
      ),
    )
    return NextResponse.json({ ok: true, updated: valid.length })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
