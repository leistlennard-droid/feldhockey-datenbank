import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { apiErrorMessage } from '@/lib/apiError'

export const runtime = 'nodejs'

const PatchSchema = z.object({
  title: z.string().min(1).optional(),
  part: z.string().optional(),
  category: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  minutes: z.number().int().min(0).max(240).nullable().optional(),
  tags: z.array(z.string()).optional(),
  imageUrl: z.string().nullable().optional(),
})

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    const d = PatchSchema.parse(await req.json())
    const updated = await prisma.exercise.update({ where: { id: params.id }, data: d })
    return NextResponse.json(updated)
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  try {
    await prisma.exercise.delete({ where: { id: params.id } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
