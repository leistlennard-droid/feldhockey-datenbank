import { redirect } from 'next/navigation'
import { getSelectedTeamId, getTeams } from '@/lib/team'
import { getPerms } from '@/lib/permissions'
import { NoAccess } from '@/components/NoAccess'
import { ScoutingOverview } from '@/components/ScoutingOverview'

export const dynamic = 'force-dynamic'

export default async function ScoutingPage() {
  const perms = await getPerms()
  if (!perms.SCOUTING.view) return <NoAccess area="Scouting" />
  // Trainer-Mannschaft gewählt → Kandidaten stehen im Trainer-Bereich
  const selected = getSelectedTeamId()
  if ((await getTeams()).some((t) => t.id === selected && t.kind === 'STAFF')) redirect('/trainer?tab=kandidaten')
  return <ScoutingOverview />
}
