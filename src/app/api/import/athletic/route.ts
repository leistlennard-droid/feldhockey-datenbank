import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { allowedPlayerWhere } from '@/lib/access'
import { readXlsxFirstSheet } from '@/lib/xlsx'
import { ATHLETIC_TESTS, bestAttempt, attemptsNote } from '@/lib/labels'
import { apiErrorMessage } from '@/lib/apiError'

export const runtime = 'nodejs'

function parseCsv(text: string): string[][] {
  const t = text.replace(/^﻿/, '')
  const delim = t.split('\n')[0]?.includes(';') ? ';' : ','
  return t
    .split(/\r?\n/)
    .filter((l) => l.trim() !== '')
    .map((line) => {
      const out: string[] = []
      let cur = ''
      let q = false
      for (let i = 0; i < line.length; i++) {
        const c = line[i]
        if (q) {
          if (c === '"' && line[i + 1] === '"') { cur += '"'; i++ }
          else if (c === '"') q = false
          else cur += c
        } else if (c === '"') q = true
        else if (c === delim) { out.push(cur); cur = '' }
        else cur += c
      }
      out.push(cur)
      return out.map((s) => s.trim())
    })
}

function toMatrix(buf: Buffer): string[][] {
  try {
    return readXlsxFirstSheet(buf)
  } catch {
    return parseCsv(buf.toString('utf8'))
  }
}

export async function POST(req: Request) {
  try {
    const form = await req.formData()
    const file = form.get('file')
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Keine Datei hochgeladen.' }, { status: 400 })
    }
    const buf = Buffer.from(await file.arrayBuffer())

    let matrix: string[][]
    try {
      matrix = toMatrix(buf)
    } catch (e: any) {
      return NextResponse.json(
        { error: `Datei konnte nicht gelesen werden: ${e.message}` },
        { status: 400 },
      )
    }
    if (matrix.length < 2) {
      return NextResponse.json({ error: 'Keine Datenzeilen gefunden.' }, { status: 400 })
    }

    const header = matrix[0].map((h) => (h ?? '').trim())
    const findCol = (pred: (h: string) => boolean) => header.findIndex(pred)
    const idCol = findCol((h) => h.toLowerCase() === 'spieler-id')
    const dateCol = findCol((h) => h.toLowerCase().startsWith('datum'))
    const condCol = findCol((h) => h.toLowerCase().startsWith('bedingungen'))
    if (idCol < 0) {
      return NextResponse.json(
        { error: 'Spalte „Spieler-ID" fehlt — bitte die exportierte Vorlage verwenden.' },
        { status: 400 },
      )
    }
    // Pro Test 2 Versuchsspalten "<Label> V1 (<unit>)" / "V2"; Fallback:
    // alte einspaltige Vorlage "<Label> (<unit>)".
    const testCols = ATHLETIC_TESTS.map((def) => {
      const lbl = def.label.toLowerCase()
      const v1 = header.findIndex(
        (h) => h.toLowerCase() === `${def.label} v1 (${def.unit})`.toLowerCase(),
      )
      const v2 = header.findIndex(
        (h) => h.toLowerCase() === `${def.label} v2 (${def.unit})`.toLowerCase(),
      )
      const cols: number[] = []
      if (v1 >= 0) cols.push(v1)
      if (v2 >= 0) cols.push(v2)
      if (cols.length === 0) {
        let single = header.findIndex(
          (h) => h.toLowerCase() === `${def.label} (${def.unit})`.toLowerCase(),
        )
        if (single < 0) {
          single = header.findIndex(
            (h) => h.toLowerCase().includes(lbl) && !h.toLowerCase().includes('id'),
          )
        }
        if (single >= 0) cols.push(single)
      }
      return { def, cols }
    }).filter((x) => x.cols.length > 0)

    const dataRows = matrix.slice(1).filter((r) => (r[idCol] ?? '').trim() !== '')
    const ids = Array.from(new Set(dataRows.map((r) => r[idCol].trim())))
    const players = await prisma.player.findMany({
      where: { id: { in: ids }, ...allowedPlayerWhere() },
      select: { id: true, firstName: true, lastName: true, teamId: true },
    })
    const pMap = new Map(players.map((p) => [p.id, p]))

    let created = 0
    const skipped: { name: string; reason: string }[] = []

    for (const r of dataRows) {
      const pid = r[idCol].trim()
      const player = pMap.get(pid)
      const who = player ? `${player.firstName} ${player.lastName}` : (r[1] ?? pid)
      if (!player) {
        skipped.push({ name: who, reason: 'Spielerin nicht gefunden (Spieler-ID)' })
        continue
      }
      const rawDate = (dateCol >= 0 ? r[dateCol] : '')?.trim()
      let when = rawDate ? new Date(rawDate) : new Date()
      if (isNaN(when.getTime())) when = new Date()
      const cond = (condCol >= 0 ? r[condCol] : '')?.trim() || null

      const dayStart = new Date(
        Date.UTC(when.getUTCFullYear(), when.getUTCMonth(), when.getUTCDate()),
      )
      const dayEnd = new Date(dayStart.getTime() + 86_400_000)

      for (const { def, cols } of testCols) {
        const attempts: number[] = []
        let badRaw: string | null = null
        for (const ci of cols) {
          const raw = (r[ci] ?? '').trim()
          if (raw === '') continue
          const n = parseFloat(raw.replace(',', '.'))
          if (Number.isFinite(n)) attempts.push(n)
          else badRaw = raw
        }
        if (attempts.length === 0) {
          if (badRaw != null) {
            skipped.push({ name: who, reason: `${def.label}: „${badRaw}" ist kein Zahlenwert` })
          }
          continue
        }
        const best = bestAttempt(attempts, def.better)
        if (best == null) continue
        const note = attemptsNote(attempts)
        const dup = await prisma.athleticTest.findFirst({
          where: {
            playerId: pid,
            testType: def.type as any,
            value: best,
            testedAt: { gte: dayStart, lt: dayEnd },
          },
          select: { id: true },
        })
        if (dup) {
          skipped.push({ name: who, reason: `${def.label}: bereits erfasst (${best})` })
          continue
        }
        await prisma.athleticTest.create({
          data: {
            playerId: pid,
            testedAt: when,
            testType: def.type as any,
            value: best,
            unit: def.unit,
            condition: cond,
            notes: note,
            teamId: player.teamId ?? null,
          },
        })
        created++
      }
    }

    return NextResponse.json({
      rows: dataRows.length,
      created,
      skipped,
    })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
