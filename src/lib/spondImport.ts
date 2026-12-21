// Mappt die Zeilen eines Spond/Vereins-Mitglieder-Sheets auf Spielerinnen.
// Erwartete Spalten (Header in Zeile 0):
//  - "Name des Kindes"        → Vor-/Nachname
//  - "Mobilnummer des Kindes" → Handynummer
//  - "Geburtsdatum"           → dd.mm.yyyy
//  - "Rückennummer"           → Trikotnummer
//  - weitere Flag-Spalten (z.B. "wU12,1") → mit "X" markiert = Unterteam
//    rein numerische Header (z.B. "2014") gelten als Jahrgang und werden ignoriert.

export type ParsedPlayer = {
  firstName: string
  lastName: string
  birthDate: Date | null
  jersey: number | null
  phone: string | null
  subTeam: string | null
  rawName: string
}

function norm(s: string): string {
  return (s || '').trim().toLowerCase()
}

function findCol(header: string[], needle: string): number {
  return header.findIndex((h) => norm(h).includes(norm(needle)))
}

function parseDate(s: string): Date | null {
  const m = (s || '').trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/)
  if (!m) return null
  const d = new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]))
  return isNaN(d.getTime()) ? null : d
}

export function parseSpond(rows: string[][]): {
  players: ParsedPlayer[]
  total: number
} {
  if (rows.length < 2) return { players: [], total: 0 }
  const header = rows[0]

  const nameIdx = findCol(header, 'Name des Kindes')
  const phoneIdx = findCol(header, 'Mobilnummer')
  const birthIdx = findCol(header, 'Geburtsdatum')
  const jerseyIdx = findCol(header, 'Rückennummer')

  const known = new Set([nameIdx, phoneIdx, birthIdx, jerseyIdx])
  // Unterteam-Flag-Spalten: Header gesetzt, nicht bekannt, nicht rein numerisch (= Jahrgang)
  const subCols: { idx: number; label: string }[] = []
  header.forEach((h, i) => {
    const t = (h || '').trim()
    if (!t || known.has(i)) return
    if (/^\d+$/.test(t)) return // Jahrgang (z.B. 2014) ignorieren
    subCols.push({ idx: i, label: t.replace(/,/g, '.') })
  })

  const players: ParsedPlayer[] = []
  let total = 0
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i]
    const rawName = (row[nameIdx] || '').trim()
    if (!rawName) continue
    total++

    const parts = rawName.split(/\s+/)
    const firstName = parts[0]
    const lastName = parts.length > 1 ? parts.slice(1).join(' ') : '—'

    const subs = subCols
      .filter((sc) => (row[sc.idx] || '').trim().toUpperCase() === 'X')
      .map((sc) => sc.label)

    const jraw = (row[jerseyIdx] || '').trim()
    const jnum = jraw ? parseInt(jraw, 10) : NaN

    players.push({
      firstName,
      lastName,
      birthDate: parseDate(row[birthIdx] || ''),
      jersey: Number.isFinite(jnum) ? jnum : null,
      phone: (row[phoneIdx] || '').trim() || null,
      subTeam: subs.length ? subs.join(', ') : null,
      rawName,
    })
  }
  return { players, total }
}
