import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { denyCoachEdit } from '@/lib/access'
import { getSession } from '@/lib/session'
import { AgreementSchema, TalkSchema } from '@/lib/coach'
import { apiErrorMessage } from '@/lib/apiError'

const Schema = TalkSchema.extend({ agreements: z.array(AgreementSchema).max(20).default([]) })

// Gespräch protokollieren, Vereinbarungen daraus werden im selben Schritt angelegt
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const denied = await denyCoachEdit(params.id)
  if (denied) return denied
  try {
    const { agreements, ...d } = Schema.parse(await req.json())
    const authorName = getSession()!.name
    const created = await prisma.coachTalk.create({
      data: {
        ...d,
        date: new Date(d.date),
        targetId: params.id,
        authorName,
        agreements: {
          create: agreements.map((a) => ({
            ...a,
            dueDate: a.dueDate ? new Date(a.dueDate) : null,
            targetId: params.id,
            authorName,
          })),
        },
      },
    })
    return NextResponse.json(created, { status: 201 })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
