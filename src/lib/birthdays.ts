import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { getSession, isAdmin } from '@/lib/session'
import { getPerms } from '@/lib/permissions'
import { playerTeamIds } from '@/lib/playerTeams'
import { playerTeamWhere, scoutingTeamWhere } from '@/lib/team'

export type BirthdayPerson = {
  firstName: string
  lastName: string
  birthDate: Date
  teamIds: string[]
  staff: boolean // true = Trainerteam (vertraulich, siehe lib/access.ts)
}

// Aktive Spielerinnen und das eigene Trainerteam (keine Kandidaten) mit Geburtsdatum.
// staffWhere = null: ohne Trainerteam.
export async function loadBirthdayPeople(
  playerWhere: Prisma.PlayerWhereInput,
  staffWhere: Prisma.ScoutingTargetWhereInput | null,
): Promise<BirthdayPerson[]> {
  const select = { firstName: true, lastName: true, birthDate: true, teamId: true } as const
  const [players, coaches] = await Promise.all([
    prisma.player.findMany({ where: { AND: [{ leftAt: null }, playerWhere] }, select: { ...select, extraTeamIds: true } }),
    staffWhere
      ? prisma.scoutingTarget.findMany({
          where: { AND: [{ inClub: true, birthDate: { not: null }, team: { kind: 'STAFF' } }, staffWhere] },
          select,
        })
      : [],
  ])
  return [
    ...players.map((p) => ({ ...p, teamIds: playerTeamIds(p), staff: false })),
    ...coaches.map((c) => ({ ...c, birthDate: c.birthDate!, teamIds: c.teamId ? [c.teamId] : [], staff: true })),
  ]
}

// Abgewählt nur, wenn alle Mannschaften der Person abgewählt sind.
export function isMuted(p: BirthdayPerson, muted: Set<string>): boolean {
  return p.teamIds.length > 0 && p.teamIds.every((id) => muted.has(id))
}

// Wer spielt und zugleich trainiert, soll nur einmal auftauchen.
export function uniquePeople(list: BirthdayPerson[]): BirthdayPerson[] {
  const seen = new Set<string>()
  return list.filter((p) => {
    const key = `${p.firstName}|${p.lastName}|${p.birthDate.toISOString().slice(0, 10)}`.toLowerCase()
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

// Geburtstage für die aktuelle Session: Team-Auswahl, Zugriff und die
// persönlich abgewählten Mannschaften (nur Admins, /account) sind berücksichtigt.
export async function sessionBirthdayPeople(): Promise<BirthdayPerson[]> {
  const s = getSession()
  if (!s) return []
  const [perms, user] = await Promise.all([
    getPerms(),
    isAdmin(s)
      ? prisma.user.findUnique({ where: { id: s.uid }, select: { birthdayMutedTeamIds: true } })
      : null,
  ])
  const muted = new Set(user?.birthdayMutedTeamIds ?? [])
  const people = await loadBirthdayPeople(playerTeamWhere(), perms.SCOUTING.view ? scoutingTeamWhere() : null)
  return uniquePeople(people.filter((p) => !isMuted(p, muted)))
}
