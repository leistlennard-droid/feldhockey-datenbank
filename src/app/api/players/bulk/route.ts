import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { POSITION_VALUES } from '@/lib/labels'
import { apiErrorMessage } from '@/lib/apiError'
import { denyPlayers } from '@/lib/access'

const Schema = z.object({
  ids: z.array(z.string().min(1)).min(1),
  action: z.enum(['archive', 'delete', 'setPosition', 'setSubTeam', 'setTrainingGroup']),
  value: z.string().nullable().optional(),
  reason: z.string().nullable().optional(),
})

export async function POST(req: Request) {
  try {
    const d = Schema.parse(await req.json())
    const denied = await denyPlayers(d.ids)
    if (denied) return denied

    if (d.action === 'setPosition' && !POSITION_VALUES.includes(d.value as any)) {
      return NextResponse.json({ error: 'Ungültige Position.' }, { status: 400 })
    }

    const players = await prisma.player.findMany({
      where: { id: { in: d.ids } },
      select: { id: true, firstName: true, lastName: true, position: true, subTeam: true, trainingGroup: true, status: true },
    })

    let updated = 0
    const skipped: { name: string; reason: string }[] = []

    for (const p of players) {
      const name = `${p.firstName} ${p.lastName}`
      try {
        if (d.action === 'archive') {
          await prisma.player.update({
            where: { id: p.id },
            data: { status: 'INACTIVE', leftAt: new Date(), leftReason: d.reason || null },
          })
          updated++
        } else if (d.action === 'delete') {
          // Endgültig löschen (inkl. verknüpfter Daten via Cascade-Relations)
          await prisma.player.delete({ where: { id: p.id } })
          updated++
        } else if (d.action === 'setPosition') {
          if (p.position === d.value) { skipped.push({ name, reason: 'bereits ' + d.value }); continue }
          await prisma.$transaction([
            prisma.player.update({ where: { id: p.id }, data: { position: d.value as any } }),
            prisma.playerAudit.create({
              data: { playerId: p.id, field: 'position', oldValue: p.position, newValue: d.value ?? null },
            }),
          ])
          updated++
        } else if (d.action === 'setSubTeam') {
          const next = d.value && d.value.trim() ? d.value.trim() : null
          if ((p.subTeam ?? null) === next) { skipped.push({ name, reason: 'unverändert' }); continue }
          await prisma.$transaction([
            prisma.player.update({ where: { id: p.id }, data: { subTeam: next } }),
            prisma.playerAudit.create({
              data: { playerId: p.id, field: 'subTeam', oldValue: p.subTeam ?? null, newValue: next },
            }),
          ])
          updated++
        } else if (d.action === 'setTrainingGroup') {
          const next = d.value && d.value.trim() ? d.value.trim() : null
          if ((p.trainingGroup ?? null) === next) { skipped.push({ name, reason: 'unverändert' }); continue }
          await prisma.$transaction([
            prisma.player.update({ where: { id: p.id }, data: { trainingGroup: next } }),
            prisma.playerAudit.create({
              data: { playerId: p.id, field: 'trainingGroup', oldValue: p.trainingGroup ?? null, newValue: next },
            }),
          ])
          updated++
        }
      } catch (e: any) {
        skipped.push({ name, reason: e?.message ?? 'Fehler' })
      }
    }

    return NextResponse.json({ updated, skipped, total: d.ids.length })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
