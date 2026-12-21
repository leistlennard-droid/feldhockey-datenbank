import { prisma } from '@/lib/prisma'
import { viaPlayerTeamWhere } from '@/lib/team'
import { getPerms } from '@/lib/permissions'
import { NoAccess } from '@/components/NoAccess'
import { ConversationList, type ConversationRow } from '@/components/ConversationList'

export const dynamic = 'force-dynamic'

export default async function ConversationsPage() {
  const conversations = await prisma.conversation.findMany({
    where: viaPlayerTeamWhere(),
    orderBy: { date: 'desc' },
    include: {
      player: { select: { firstName: true, lastName: true, id: true } },
      ledBy: { select: { name: true } },
    },
    take: 100,
  })

  const perms = await getPerms()
  if (!perms.CONVERSATIONS.view) return <NoAccess area="Gespräche" />
  const editable = perms.CONVERSATIONS.edit

  const rows: ConversationRow[] = conversations.map((c) => ({
    id: c.id,
    date: c.date.toISOString().slice(0, 10),
    topic: c.topic,
    mood: c.mood,
    summary: c.summary,
    notes: c.notes,
    agreements: c.agreements,
    tags: c.tags,
    confidential: c.confidential,
    ledByName: c.ledBy?.name ?? null,
    playerName: `${c.player.firstName} ${c.player.lastName}`,
    playerHref: `/players/${c.player.id}`,
  }))

  return (
    <div>
      <h1 className="page-title mb-4">Gespräche · gesamtes Team</h1>
      <div className="card">
        <ConversationList conversations={rows} editable={editable} />
      </div>
    </div>
  )
}
