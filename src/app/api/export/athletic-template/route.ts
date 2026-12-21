import { prisma } from '@/lib/prisma'
import { playerTeamWhere } from '@/lib/team'
import { ATHLETIC_TESTS } from '@/lib/labels'
import { writeXlsxSingleSheet, type XlsxCell } from '@/lib/xlsx'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Excel-Vorlage für den Testtag: nur Name (+ technische Spalte "Spieler-ID"
// als Schlüssel — nicht ändern), je Athletik-Test V1/V2 zum Eintragen.
// Optional: ?ids=a,b,c schränkt auf ausgewählte Teilnehmerinnen ein.
export async function GET(req: Request) {
  const idsParam = new URL(req.url).searchParams.get('ids')
  const ids = idsParam
    ? idsParam.split(',').map((s) => s.trim()).filter(Boolean)
    : null

  const players = await prisma.player.findMany({
    where: {
      ...playerTeamWhere(),
      leftAt: null,
      ...(ids && ids.length ? { id: { in: ids } } : {}),
    },
    orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
    select: { id: true, firstName: true, lastName: true },
  })

  const today = new Date().toISOString().slice(0, 10)

  const header: XlsxCell[] = [
    'Spieler-ID',
    'Name',
    ...ATHLETIC_TESTS.flatMap((t) => [
      `${t.label} V1 (${t.unit})`,
      `${t.label} V2 (${t.unit})`,
    ]),
    'Datum (JJJJ-MM-TT)',
    'Bedingungen',
  ]

  const rows: XlsxCell[][] = [header]
  for (const p of players) {
    rows.push([
      p.id,
      `${p.firstName} ${p.lastName}`,
      ...ATHLETIC_TESTS.flatMap(() => ['' as XlsxCell, '' as XlsxCell]),
      today,
      '',
    ])
  }

  const buf = writeXlsxSingleSheet(rows, 'Testtag')
  const fname = `athletik-vorlage-${today}.xlsx`
  return new Response(new Uint8Array(buf), {
    headers: {
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${fname}"`,
      'Cache-Control': 'no-store',
    },
  })
}
