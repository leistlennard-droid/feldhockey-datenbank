import { buildBackup } from '@/lib/backup'
import { getSession, isAdmin } from '@/lib/session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Vollständiges Backup als JSON-Download. Enthält alle Teams inkl.
// vertraulicher Gespräche und medizinischer Daten → nur für Admins.
export async function GET() {
  if (!isAdmin(getSession())) {
    return Response.json({ error: 'Nur Admins dürfen das Backup herunterladen.' }, { status: 403 })
  }
  const backup = await buildBackup()
  const day = new Date().toISOString().slice(0, 10)
  return new Response(JSON.stringify(backup, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="hockey-backup-${day}.json"`,
      'Cache-Control': 'no-store',
    },
  })
}
