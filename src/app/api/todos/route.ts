import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { getSession, canEdit } from '@/lib/session'
import { notifyUserIds } from '@/lib/push'
import { apiErrorMessage } from '@/lib/apiError'

export const runtime = 'nodejs'

const PostSchema = z.object({
  title: z.string().min(1).max(300),
  assigneeId: z.string().nullable().optional(),
  dueDate: z.string().nullable().optional(),
  teamId: z.string().nullable().optional(),
})

export async function GET() {
  if (!canEdit(getSession())) return NextResponse.json({ error: 'Nur Trainerstab.' }, { status: 403 })
  const [openTodos, doneTodos] = await Promise.all([
    prisma.coachTodo.findMany({ where: { done: false }, orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }] }),
    prisma.coachTodo.findMany({ where: { done: true }, orderBy: { createdAt: 'desc' }, take: 10 }),
  ])
  return NextResponse.json({ open: openTodos, done: doneTodos })
}

export async function POST(req: Request) {
  const s = getSession()
  if (!canEdit(s)) return NextResponse.json({ error: 'Nur Trainerstab.' }, { status: 403 })
  try {
    const d = PostSchema.parse(await req.json())
    let assigneeName: string | null = null
    if (d.assigneeId) {
      const u = await prisma.user.findUnique({ where: { id: d.assigneeId }, select: { name: true } })
      assigneeName = u?.name ?? null
    }
    const created = await prisma.coachTodo.create({
      data: {
        title: d.title,
        assigneeId: d.assigneeId ?? null,
        assigneeName,
        dueDate: d.dueDate ? new Date(d.dueDate) : null,
        teamId: d.teamId ?? null,
        createdByName: s!.name,
      },
    })
    if (d.assigneeId && d.assigneeId !== s!.uid) {
      await notifyUserIds([d.assigneeId], {
        title: '✅ Neue Aufgabe',
        body: `${s!.name}: ${d.title}${created.dueDate ? ` (bis ${created.dueDate.toISOString().slice(0, 10)})` : ''}`,
        url: '/dashboard',
      })
    }
    return NextResponse.json(created, { status: 201 })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
