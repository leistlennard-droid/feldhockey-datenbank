import { notFound } from 'next/navigation'
import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { inTeams } from '@/lib/playerTeams'
import { formatDate, positionShort } from '@/lib/labels'
import { LineupPitch, Jersey, type PitchPlayer } from '@/components/LineupPitch'
import { PrintButton } from '@/components/PrintButton'
import {
  getFormation,
  BENCH_SIZE,
  colorHex,
  lineupModeLabel,
  pitchVariant,
  type LineupMode,
  type SquadPlayer,
} from '@/lib/lineup'
import { EditLineupButton } from '@/components/EditLineupButton'
import { GameWrapUp } from '@/components/GameWrapUp'
import { getSession, canEdit } from '@/lib/session'
import { NotesThread } from '@/components/NotesThread'
import type { LineupInitial } from '@/components/LineupEditor'

export const dynamic = 'force-dynamic'

export default async function LineupViewPage({ params }: { params: { id: string } }) {
  const lineup = await prisma.lineup.findUnique({
    where: { id: params.id },
    include: { team: true },
  })
  if (!lineup) notFound()

  const slots = (lineup.slots as (string | null)[]) ?? []
  const bench = (lineup.bench as string[]) ?? []
  const mode = lineup.mode as LineupMode
  const tpl = getFormation(mode, lineup.formation)
  const colors = (lineup.colors as Record<string, string>) ?? {}
  const posOverrides = (lineup.posOverrides as Record<string, string>) ?? {}
  const roles = (lineup.roles as Record<string, string>) ?? {}
  const benchSlots = BENCH_SIZE[mode]
  const ids = [...slots.filter((s): s is string => !!s), ...bench]
  const players = ids.length
    ? await prisma.player.findMany({
        where: { id: { in: ids } },
        select: { id: true, firstName: true, lastName: true, jerseyNumber: true, position: true, isCaptain: true, subTeam: true },
      })
    : []
  const map: Record<string, PitchPlayer> = Object.fromEntries(
    players.map((p) => [
      p.id,
      { name: `${p.firstName} ${p.lastName}`, jersey: p.jerseyNumber, position: p.position, isCaptain: p.isCaptain },
    ]),
  )

  // Reha-Warnung: aufgestellte Spielerinnen mit offenem Ausfall, die (noch)
  // nicht freigegeben / nicht spielfit sind.
  const openAbsences = ids.length
    ? await prisma.absence.findMany({
        where: { playerId: { in: ids }, actualReturn: null },
        select: { playerId: true, rtpStage: true, trainingCleared: true, restrictions: true },
      })
    : []
  const fitnessWarnings = openAbsences
    .filter((a) => !a.trainingCleared && a.rtpStage !== 'MATCH_FIT')
    .map((a) => {
      const p = players.find((x) => x.id === a.playerId)
      return {
        name: p ? `${p.firstName} ${p.lastName}` : '',
        restrictions: a.restrictions,
      }
    })
    .filter((w) => w.name)

  // Daten für den Edit-Modus: vorhandenes squad + aktiver Team-Kader (für "Bank auffüllen")
  const squad: SquadPlayer[] = players.map((p) => ({
    id: p.id,
    name: `${p.firstName} ${p.lastName}`,
    jersey: p.jerseyNumber,
    position: p.position,
    isCaptain: p.isCaptain,
    subTeam: p.subTeam,
  }))
  const roster: SquadPlayer[] = lineup.teamId
    ? (
        await prisma.player.findMany({
          where: { ...inTeams(lineup.teamId), leftAt: null },
          select: { id: true, firstName: true, lastName: true, jerseyNumber: true, position: true, isCaptain: true, subTeam: true },
        })
      ).map((p) => ({
        id: p.id,
        name: `${p.firstName} ${p.lastName}`,
        jersey: p.jerseyNumber,
        position: p.position,
        isCaptain: p.isCaptain,
        subTeam: p.subTeam,
      }))
    : squad
  const editInitial: LineupInitial = {
    mode,
    formation: lineup.formation ?? null,
    subTeam: lineup.subTeam ?? null,
    date: new Date(lineup.date).toISOString().slice(0, 10),
    opponent: lineup.opponent ?? null,
    notesOffense: lineup.notesOffense ?? null,
    notesDefense: lineup.notesDefense ?? null,
    notesGeneral: lineup.notesGeneral ?? null,
    slots,
    colors,
    posOverrides,
    roles,
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-3 print:hidden">
        <Link href="/lineups" className="text-xs text-ink-secondary hover:underline">
          ← zurück zu Aufstellungen
        </Link>
        <div className="flex gap-2">
          <EditLineupButton
            lineupId={lineup.id}
            teamId={lineup.teamId}
            initial={editInitial}
            squad={squad}
            roster={roster}
          />
          <PrintButton />
          {canEdit(getSession()) && (
            <GameWrapUp
              date={lineup.date.toISOString()}
              opponent={lineup.opponent}
              players={ids
                .map((id) => players.find((p) => p.id === id))
                .filter((p): p is (typeof players)[number] => !!p)
                .map((p) => ({ id: p.id, name: `${p.firstName} ${p.lastName}`, jersey: p.jerseyNumber }))}
            />
          )}
        </div>
      </div>

      <div className="card">
        <h1 className="page-title">
          Aufstellung · {formatDate(lineup.date)}
          {lineup.opponent && ` · vs. ${lineup.opponent}`}
        </h1>
        <p className="text-sm text-ink-secondary mb-4">
          {lineupModeLabel(mode)}
          {mode !== 'HALLE' && lineup.formation && ` · Grundordnung ${lineup.formation}`}
          {lineup.subTeam && ` · ${lineup.subTeam}`}
          {lineup.team && ` · ${lineup.team.category} · ${lineup.team.name}`}
        </p>

        {fitnessWarnings.length > 0 && (
          <div className="mb-4 rounded-md border border-warn/40 bg-warn-bg px-3 py-2 text-sm">
            <span className="font-medium">⚠ Nicht freigegeben / nicht spielfit:</span>{' '}
            {fitnessWarnings.map((w, i) => (
              <span key={i}>
                {i > 0 && ' · '}
                {w.name}{w.restrictions ? ` (${w.restrictions})` : ''}
              </span>
            ))}
          </div>
        )}

        <div className="grid md:grid-cols-2 gap-6">
          <LineupPitch tpl={tpl} slots={slots} players={map} colors={colors} roles={roles} variant={pitchVariant(mode)} />

          <div className="space-y-3">
            <div>
              <div className="text-xs font-medium mb-1">Bank / Ersatz</div>
              <div className="grid grid-cols-3 gap-2">
                {Array.from({ length: benchSlots }).map((_, i) => {
                  const id = bench[i]
                  const p = id ? map[id] : null
                  const hex = id ? colorHex(colors[id]) : null
                  if (!p) {
                    return (
                      <div
                        key={i}
                        className="flex items-center justify-center h-[96px] rounded border border-dashed border-border-tertiary text-[11px] italic text-ink-tertiary bg-bg-secondary/50"
                      >
                        frei
                      </div>
                    )
                  }
                  return (
                    <div key={i} className="flex flex-col items-center">
                      <Jersey label={p.jersey ?? positionShort(p.position)} accent={hex} className="w-14 h-14" />
                      <span className="text-[10px] leading-tight text-center truncate max-w-[88px]">
                        {p.name}
                      </span>
                      <span className="text-[10px] leading-tight text-center text-ink-secondary">
                        ({positionShort(posOverrides[id] ?? p.position)})
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
            <Note title="Offensiv" text={lineup.notesOffense} />
            <Note title="Defensiv" text={lineup.notesDefense} />
            <Note title="Allgemein" text={lineup.notesGeneral} />
          </div>
        </div>
      </div>

      <div className="mt-4 print:hidden">
        <NotesThread entityType="LINEUP" entityId={lineup.id} teamId={lineup.teamId} title="Aufstellungs-Feedback" />
      </div>
    </div>
  )
}

function Note({ title, text }: { title: string; text: string | null }) {
  return (
    <div>
      <div className="text-xs font-medium mb-1">Notizen {title}</div>
      <div className="text-sm whitespace-pre-wrap text-ink-secondary border border-border-tertiary rounded-md p-2 min-h-[3rem]">
        {text || '—'}
      </div>
    </div>
  )
}
