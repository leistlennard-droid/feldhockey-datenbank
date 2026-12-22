import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { getSession, canEdit } from '@/lib/session'
import { canAccessScoutingTarget } from '@/lib/access'
import webpush from 'web-push'
import { apiErrorMessage } from '@/lib/apiError'

export const runtime = 'nodejs'

const ENTITY = ['PLAYER', 'LINEUP', 'UNIT', 'SCOUT', 'GENERAL'] as const

const PostSchema = z.object({
  entityType: z.enum(ENTITY),
  entityId: z.string().min(1),
  teamId: z.string().nullable().optional(),
  body: z.string().min(1).max(4000),
})

// @Erwähnungen im Text → betroffene Nutzer per Push benachrichtigen.
async function notifyMentions(body: string, authorName: string) {
  const tokens = Array.from(body.matchAll(/@([\wäöüÄÖÜß.-]{2,})/g)).map((m) => m[1].toLowerCase())
  if (tokens.length === 0) return
  const pub = process.env.VAPID_PUBLIC_KEY
  const priv = process.env.VAPID_PRIVATE_KEY
  if (!pub || !priv) return
  try {
    const users = await prisma.user.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
    })
    const hitIds = users
      .filter((u) => tokens.some((t) => u.name.toLowerCase().includes(t)))
      .map((u) => u.id)
    if (hitIds.length === 0) return
    const subs = await prisma.pushSubscription.findMany({ where: { userId: { in: hitIds } } })
    if (subs.length === 0) return
    webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:admin@example.com', pub, priv)
    const payload = JSON.stringify({
      title: '💬 Erwähnung',
      body: `${authorName}: ${body.slice(0, 90)}`,
      url: '/dashboard',
      tag: 'mention',
    })
    for (const s of subs) {
      await webpush
        .sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload)
        .catch(() => {})
    }
  } catch {}
}

export async function GET(req: Request) {
  if (!canEdit(getSession())) {
    return NextResponse.json({ error: 'Nur Trainerstab.' }, { status: 403 })
  }
  const url = new URL(req.url)
  const entityType = url.searchParams.get('entityType')
  const entityId = url.searchParams.get('entityId')
  // Scouting-Notizen nur zu Einträgen, die man sehen darf (nie in Sammelabfragen)
  if (entityType === 'SCOUT' && !(entityId && (await canAccessScoutingTarget(entityId)))) {
    return NextResponse.json({ error: 'Eintrag nicht gefunden.' }, { status: 404 })
  }
  const items = await prisma.teamNote.findMany({
    where: {
      ...(entityType ? { entityType } : { entityType: { not: 'SCOUT' } }),
      ...(entityId ? { entityId } : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: entityType ? 200 : 30,
  })
  return NextResponse.json(items)
}

export async function POST(req: Request) {
  const s = getSession()
  if (!canEdit(s)) return NextResponse.json({ error: 'Nur Trainerstab.' }, { status: 403 })
  try {
    const d = PostSchema.parse(await req.json())
    if (d.entityType === 'SCOUT' && !(await canAccessScoutingTarget(d.entityId))) {
      return NextResponse.json({ error: 'Eintrag nicht gefunden.' }, { status: 404 })
    }
    const created = await prisma.teamNote.create({
      data: {
        entityType: d.entityType,
        entityId: d.entityId,
        teamId: d.teamId ?? null,
        authorName: s!.name,
        authorRole: s!.role,
        body: d.body,
      },
    })
    await notifyMentions(d.body, s!.name)
    return NextResponse.json(created, { status: 201 })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
