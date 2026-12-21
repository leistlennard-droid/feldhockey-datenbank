import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { apiErrorMessage } from '@/lib/apiError'

export const runtime = 'nodejs'

const Schema = z.object({
  title: z.string().min(1),
  part: z.string().default('Hauptteil'),
  category: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  minutes: z.number().int().min(0).max(240).nullable().optional(),
  tags: z.array(z.string()).default([]),
  imageUrl: z.string().nullable().optional(),
})

export async function GET(req: Request) {
  const url = new URL(req.url)
  const q = (url.searchParams.get('q') ?? '').trim().toLowerCase()
  const part = url.searchParams.get('part') ?? ''
  const items = await prisma.exercise.findMany({ orderBy: { updatedAt: 'desc' } })
  const filtered = items.filter((e) => {
    if (part && e.part !== part) return false
    if (q) {
      const hay = `${e.title} ${e.category ?? ''} ${e.description ?? ''} ${e.tags.join(' ')}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })
  return NextResponse.json(filtered)
}

export async function POST(req: Request) {
  try {
    const d = Schema.parse(await req.json())
    const created = await prisma.exercise.create({
      data: {
        title: d.title,
        part: d.part,
        category: d.category ?? null,
        description: d.description ?? null,
        minutes: d.minutes ?? null,
        tags: d.tags,
        imageUrl: d.imageUrl ?? null,
      },
    })
    return NextResponse.json(created, { status: 201 })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
