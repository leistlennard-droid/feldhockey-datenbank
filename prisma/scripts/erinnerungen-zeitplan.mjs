// Zeitplan für die Fragebogen-Erinnerungen in Supabase (idempotent, mehrfach ausführbar).
//   CRON_SECRET=… node prisma/scripts/erinnerungen-zeitplan.mjs https://adresse-des-hubs
//
// pg_cron ruft zur Minute genau /api/cron/reminders auf (Vercel-Crons sind im kostenlosen
// Tarif nur auf die Stunde genau). pg_cron rechnet in UTC, deshalb steht jede Uhrzeit für
// Sommer- und Winterzeit im Plan; die Route verschickt nur in der richtigen deutschen Stunde.
// Der Schlüssel liegt verschlüsselt im Supabase Vault, nicht im Zeitplan.
// Abschalten: select cron.unschedule(jobname) from cron.job where jobname like 'hub-erinnerung-%';

import { readFileSync, existsSync } from 'node:fs'
import { PrismaClient } from '@prisma/client'

const SECRET_NAME = 'hub_cron_secret'
const JOBS = {
  'hub-erinnerung-morgens-sommer': '0 6 * * *',
  'hub-erinnerung-morgens-winter': '0 7 * * *',
  'hub-erinnerung-abends-sommer': '15 20 * * *',
  'hub-erinnerung-abends-winter': '15 21 * * *',
}

const env = existsSync('.env') ? readFileSync('.env', 'utf8') : ''
const pick = (k) => process.env[k] || env.match(new RegExp(`^\\s*${k}\\s*=\\s*"?([^"\\r\\n]+)"?\\s*$`, 'm'))?.[1]

const base = process.argv[2]?.replace(/\/+$/, '')
const secret = pick('CRON_SECRET')
if (!base || !/^https:\/\/[a-z0-9.-]+$/i.test(base)) throw new Error('Bitte die Adresse des Hubs angeben (https://…).')
if (!secret) throw new Error('CRON_SECRET fehlt.')

const prisma = new PrismaClient({ datasources: { db: { url: pick('DIRECT_URL') || pick('DATABASE_URL') } } })

const command = `select net.http_get(
  url := '${base}/api/cron/reminders',
  headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = '${SECRET_NAME}')),
  timeout_milliseconds := 60000
)`

try {
  await prisma.$executeRawUnsafe('create extension if not exists pg_cron')
  await prisma.$executeRawUnsafe('create extension if not exists pg_net')

  const [existing] = await prisma.$queryRaw`select id::text from vault.secrets where name = ${SECRET_NAME}`
  if (existing) await prisma.$queryRaw`select vault.update_secret(${existing.id}::uuid, ${secret})::text`
  else await prisma.$queryRaw`select vault.create_secret(${secret}, ${SECRET_NAME})::text`

  for (const [name, schedule] of Object.entries(JOBS)) {
    await prisma.$queryRaw`select cron.schedule(${name}, ${schedule}, ${command})::text`
  }

  // Probeaufruf: außerhalb der Stunden 8 und 22 antwortet die Route nur mit „skipped“.
  const [{ id }] = await prisma.$queryRawUnsafe(`${command}::text as id`)
  let answer
  for (let i = 0; i < 30 && !answer; i++) {
    await new Promise((r) => setTimeout(r, 1000))
    ;[answer] = await prisma.$queryRaw`select status_code, error_msg from net._http_response where id = ${id}::bigint`
  }
  console.table(await prisma.$queryRaw`select jobname, schedule, active from cron.job where jobname like 'hub-erinnerung-%' order by jobname`)
  console.log('Probeaufruf:', answer ? answer.status_code ?? answer.error_msg : 'keine Antwort nach 30 Sekunden')
  if (answer?.status_code !== 200) process.exitCode = 1
} finally {
  await prisma.$disconnect()
}
