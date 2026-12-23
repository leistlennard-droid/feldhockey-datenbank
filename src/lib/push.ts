import webpush from 'web-push'
import { prisma } from '@/lib/prisma'

let configured = false
function ensureVapid(): boolean {
  const pub = process.env.VAPID_PUBLIC_KEY
  const priv = process.env.VAPID_PRIVATE_KEY
  if (!pub || !priv) return false
  if (!configured) {
    webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:admin@example.com', pub, priv)
    configured = true
  }
  return true
}

type Payload = { title: string; body: string; url?: string; tag?: string }

// Push an bestimmte Nutzer (per User-Id).
export async function notifyUserIds(
  userIds: string[],
  payload: Payload,
): Promise<{ sent: number }> {
  if (!ensureVapid() || userIds.length === 0) return { sent: 0 }
  try {
    const subs = await prisma.pushSubscription.findMany({ where: { userId: { in: userIds } } })
    const body = JSON.stringify({ url: '/', tag: 'notify', ...payload })
    let sent = 0
    for (const s of subs) {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          body,
        )
        sent++
      } catch (e: any) {
        if (e?.statusCode === 404 || e?.statusCode === 410) {
          await prisma.pushSubscription.delete({ where: { endpoint: s.endpoint } }).catch(() => {})
        }
      }
    }
    return { sent }
  } catch {
    return { sent: 0 }
  }
}

// Push an alle Nutzer mit passender Rolle, die auf eines dieser Teams zugreifen dürfen.
export async function notifyByRoleTeam(
  roles: string[],
  teamIds: string[],
  payload: Payload,
): Promise<{ sent: number }> {
  if (!ensureVapid()) return { sent: 0 }
  try {
    const users = await prisma.user.findMany({
      where: { isActive: true, role: { in: roles as any } },
      select: { id: true, role: true, allowedTeamIds: true },
    })
    const targetIds = users
      .filter(
        (u) =>
          u.role === 'ADMIN' ||
          u.allowedTeamIds.length === 0 ||
          teamIds.some((id) => u.allowedTeamIds.includes(id)),
      )
      .map((u) => u.id)
    if (targetIds.length === 0) return { sent: 0 }

    const subs = await prisma.pushSubscription.findMany({
      where: { userId: { in: targetIds } },
    })
    const body = JSON.stringify({ url: '/', tag: 'handoff', ...payload })
    let sent = 0
    for (const s of subs) {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          body,
        )
        sent++
      } catch (e: any) {
        if (e?.statusCode === 404 || e?.statusCode === 410) {
          await prisma.pushSubscription.delete({ where: { endpoint: s.endpoint } }).catch(() => {})
        }
      }
    }
    return { sent }
  } catch {
    return { sent: 0 }
  }
}

// Push an Spieler über ihren persönlichen Fragebogen-Link.
export async function notifyPlayers(
  players: { id: string; surveyAccess: { token: string } | null }[],
  payload: Omit<Payload, 'url'>,
): Promise<number> {
  if (!ensureVapid() || players.length === 0) return 0
  const url = new Map(players.map((p) => [p.id, `/f/${p.surveyAccess?.token}`]))
  const subs = await prisma.pushSubscription.findMany({ where: { playerId: { in: players.map((p) => p.id) } } })
  const results = await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify({ ...payload, url: url.get(s.playerId!) }),
          { TTL: 4 * 3600 },
        )
        return 1
      } catch (e: any) {
        if (e?.statusCode === 404 || e?.statusCode === 410) {
          await prisma.pushSubscription.delete({ where: { endpoint: s.endpoint } }).catch(() => {})
        }
        return 0
      }
    }),
  )
  return results.reduce<number>((a, b) => a + b, 0)
}
