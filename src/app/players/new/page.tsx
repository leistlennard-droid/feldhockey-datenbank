import Link from 'next/link'
import { getTeams } from '@/lib/team'
import { PlayerForm } from '@/components/PlayerForm'

export const dynamic = 'force-dynamic'

export default async function NewPlayerPage() {
  const teams = (await getTeams()).filter((t) => !t.archived && t.kind === 'PLAYERS')

  return (
    <div>
      <Link href="/" className="text-xs text-ink-secondary hover:underline mb-3 inline-block">
        ← zurück zum Kader
      </Link>
      <h1 className="page-title mb-4">Neue Spielerin anlegen</h1>
      <PlayerForm teams={teams} />
    </div>
  )
}
