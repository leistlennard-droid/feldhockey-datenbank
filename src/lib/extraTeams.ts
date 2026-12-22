import { NextResponse } from 'next/server'
import type { Team } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { denyTeam } from '@/lib/access'
import { isAdultCategory } from '@/lib/season'

// Prüft Mannschaften, in die jemand zusätzlich aufgenommen werden soll:
// erlaubt, vorhanden und eine Erwachsenen-Mannschaft.
export async function checkExtraTeams(ids: string[]): Promise<{ error: NextResponse | null; teams: Team[] }> {
  if (ids.length === 0) return { error: null, teams: [] }
  for (const id of ids) {
    const denied = denyTeam(id)
    if (denied) return { error: denied, teams: [] }
  }
  const teams = await prisma.team.findMany({ where: { id: { in: ids }, kind: 'PLAYERS' } })
  if (teams.length !== ids.length) {
    return { error: NextResponse.json({ error: 'Mannschaft nicht gefunden.' }, { status: 404 }), teams: [] }
  }
  if (!teams.every((t) => isAdultCategory(t.category))) {
    return {
      error: NextResponse.json({ error: 'Zusätzlich geht nur in Damen- oder Herrenmannschaften.' }, { status: 400 }),
      teams: [],
    }
  }
  return { error: null, teams }
}
