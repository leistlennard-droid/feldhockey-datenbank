// Wechselplan-Modul, Schritt 1 — Datenmigration (idempotent, mehrfach ausführbar).
//   node prisma/scripts/wechselplan-step1.mjs
//
// 1. Ecken-Jobs anlegen (10 aus den Daten + RH-Stecher), minCount 1
// 2. Player.cornerOffense/cornerDefense → PlayerCornerRole mit Rang 1
//    (unbekannte Werte werden gemeldet, nicht verworfen)
// 3. 1. Damen: substitutionPlanEnabled = true
// 4. role_permissions für Bereich WECHSELPLAN
// 5. CHECK-Constraint rank 1..3
// 6. RLS auf role_permissions + neuen Tabellen
// Die alten Array-Spalten bleiben unangetastet (Löschen erst nach Prüfung).

import { readFileSync } from 'node:fs'
import { PrismaClient } from '@prisma/client'

const DAMEN1_TEAM_ID = 'cmrublsif0000yeyjexdj5oa8'

const JOBS = {
  OFFENSE: ['Schlag', 'Schlenz', 'Ableger', 'Stopper', 'Reingabe', 'VH-Stecher', 'RH-Stecher'],
  DEFENSE: ['1. Welle', '2. Welle', 'Kopfsicherung', 'Fußsicherung'],
}

// DIRECT_URL (Session-Verbindung) — robust für DDL
const env = readFileSync('.env', 'utf8')
const pick = (k) => {
  for (const l of env.split('\n')) {
    const t = l.trim()
    if (t.startsWith('#')) continue
    const m = t.match(new RegExp(`^${k}="?([^"]+)"?\\s*$`))
    if (m) return m[1]
  }
  return null
}
const url = pick('DIRECT_URL') || pick('DATABASE_URL')
const prisma = new PrismaClient({ datasources: { db: { url } } })

try {
  // 1. Jobs
  const jobId = {}
  for (const side of ['OFFENSE', 'DEFENSE']) {
    for (const [i, name] of JOBS[side].entries()) {
      const job = await prisma.cornerJob.upsert({
        where: { side_name: { side, name } },
        create: { side, name, minCount: 1, order: i },
        update: {},
      })
      jobId[`${side}:${name}`] = job.id
    }
  }
  console.log(`Jobs: ${Object.keys(jobId).length}`)

  // 2. Ränge aus den alten Arrays
  const players = await prisma.player.findMany({
    select: { id: true, firstName: true, lastName: true, cornerOffense: true, cornerDefense: true },
  })
  const rows = []
  const unknown = []
  for (const p of players) {
    for (const [side, values] of [['OFFENSE', p.cornerOffense], ['DEFENSE', p.cornerDefense]]) {
      for (const v of values) {
        const id = jobId[`${side}:${v}`]
        if (id) rows.push({ playerId: p.id, jobId: id, rank: 1 })
        else unknown.push(`${p.firstName} ${p.lastName}: ${side} „${v}"`)
      }
    }
  }
  const created = await prisma.playerCornerRole.createMany({ data: rows, skipDuplicates: true })
  console.log(`Ränge aus Arrays: ${rows.length} gefunden, ${created.count} neu angelegt`)
  if (unknown.length) {
    console.log(`⚠ Unbekannte Werte (${unknown.length}) — NICHT übernommen:`)
    for (const u of unknown) console.log('   ' + u)
  } else {
    console.log('Unbekannte Werte: keine')
  }

  // 3. Team-Merkmal
  const t = await prisma.team.update({
    where: { id: DAMEN1_TEAM_ID },
    data: { substitutionPlanEnabled: true },
    select: { category: true, substitutionPlanEnabled: true },
  })
  console.log(`Team ${t.category}: substitutionPlanEnabled = ${t.substitutionPlanEnabled}`)

  // 4. Rechte WECHSELPLAN (ADMIN ist im Code immer voll; ATHLETIC fällt auf VIEWER-Defaults)
  const perms = [
    ['COACH', true, true],
    ['PHYSIO', false, false],
    ['VIEWER', false, false],
  ]
  for (const [role, canView, canEdit] of perms) {
    await prisma.rolePermission.upsert({
      where: { role_area: { role, area: 'WECHSELPLAN' } },
      create: { role, area: 'WECHSELPLAN', canView, canEdit },
      update: { canView, canEdit },
    })
  }
  console.log('role_permissions WECHSELPLAN: COACH sehen+bearbeiten, PHYSIO/VIEWER nichts')

  // 5. CHECK-Constraint rank 1..3
  await prisma.$executeRawUnsafe(`
    do $$ begin
      if not exists (select 1 from pg_constraint where conname = 'player_corner_roles_rank_check') then
        alter table public.player_corner_roles
          add constraint player_corner_roles_rank_check check (rank between 1 and 3);
      end if;
    end $$;`)
  console.log('CHECK rank 1..3: ok')

  // 6. RLS
  for (const tbl of ['role_permissions', 'corner_jobs', 'player_corner_roles', 'substitution_plans']) {
    await prisma.$executeRawUnsafe(`alter table public.${tbl} enable row level security;`)
  }
  const noRls = await prisma.$queryRawUnsafe(`
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`)
  console.log(`Tabellen ohne RLS: ${noRls.length ? noRls.map((r) => r.relname).join(', ') : 'keine'}`)
} catch (e) {
  console.error('FEHLER:', e.message)
  process.exitCode = 1
} finally {
  await prisma.$disconnect()
}
