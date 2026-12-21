import { inflateRawSync } from 'zlib'

// ---------------------------------------------------------------------------
// Minimaler, abhängigkeitsfreier XLSX-Schreiber (ein Arbeitsblatt).
// Erzeugt eine gültige .xlsx (ZIP, STORED) die Excel öffnet und die der
// obige readXlsxFirstSheet wieder einlesen kann (Round-Trip).
// ---------------------------------------------------------------------------

function crc32(buf: Buffer): number {
  let c = ~0
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i]
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1))
  }
  return (~c) >>> 0
}

function zipStore(files: { name: string; data: Buffer }[]): Buffer {
  const local: Buffer[] = []
  const central: Buffer[] = []
  let offset = 0
  for (const f of files) {
    const nameBuf = Buffer.from(f.name, 'utf8')
    const crc = crc32(f.data)
    const size = f.data.length
    const lh = Buffer.alloc(30)
    lh.writeUInt32LE(0x04034b50, 0)
    lh.writeUInt16LE(20, 4)
    lh.writeUInt16LE(0, 6)
    lh.writeUInt16LE(0, 8) // method 0 = STORED
    lh.writeUInt16LE(0, 10)
    lh.writeUInt16LE(0, 12)
    lh.writeUInt32LE(crc, 14)
    lh.writeUInt32LE(size, 18)
    lh.writeUInt32LE(size, 22)
    lh.writeUInt16LE(nameBuf.length, 26)
    lh.writeUInt16LE(0, 28)
    local.push(lh, nameBuf, f.data)

    const ch = Buffer.alloc(46)
    ch.writeUInt32LE(0x02014b50, 0)
    ch.writeUInt16LE(20, 4)
    ch.writeUInt16LE(20, 6)
    ch.writeUInt16LE(0, 8)
    ch.writeUInt16LE(0, 10)
    ch.writeUInt16LE(0, 12)
    ch.writeUInt16LE(0, 14)
    ch.writeUInt32LE(crc, 16)
    ch.writeUInt32LE(size, 20)
    ch.writeUInt32LE(size, 24)
    ch.writeUInt16LE(nameBuf.length, 28)
    ch.writeUInt16LE(0, 30)
    ch.writeUInt16LE(0, 32)
    ch.writeUInt16LE(0, 34)
    ch.writeUInt16LE(0, 36)
    ch.writeUInt32LE(0, 38)
    ch.writeUInt32LE(offset, 42)
    central.push(ch, nameBuf)
    offset += lh.length + nameBuf.length + size
  }
  const cd = Buffer.concat(central)
  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(files.length, 8)
  eocd.writeUInt16LE(files.length, 10)
  eocd.writeUInt32LE(cd.length, 12)
  eocd.writeUInt32LE(offset, 16)
  return Buffer.concat([...local, cd, eocd])
}

function xmlEscape(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function colRef(i: number): string {
  let s = ''
  let n = i + 1
  while (n > 0) {
    const m = (n - 1) % 26
    s = String.fromCharCode(65 + m) + s
    n = Math.floor((n - 1) / 26)
  }
  return s
}

export type XlsxCell = string | number | null | undefined

// Schreibt ein einzelnes Arbeitsblatt. rows[0] kann z.B. die Kopfzeile sein.
export function writeXlsxSingleSheet(
  rows: XlsxCell[][],
  sheetName = 'Tabelle1',
): Buffer {
  const safeName = sheetName.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || 'Tabelle1'
  const rowXml = rows
    .map((cells, ri) => {
      const r = ri + 1
      const cs = cells
        .map((v, ci) => {
          const ref = `${colRef(ci)}${r}`
          if (v == null || v === '') return ''
          if (typeof v === 'number' && Number.isFinite(v)) {
            return `<c r="${ref}"><v>${v}</v></c>`
          }
          return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(String(v))}</t></is></c>`
        })
        .join('')
      return `<row r="${r}">${cs}</row>`
    })
    .join('')

  const sheet =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<sheetData>${rowXml}</sheetData></worksheet>`

  const contentTypes =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
    `<Default Extension="xml" ContentType="application/xml"/>` +
    `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
    `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
    `</Types>`

  const rels =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
    `</Relationships>`

  const workbook =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<sheets><sheet name="${xmlEscape(safeName)}" sheetId="1" r:id="rId1"/></sheets></workbook>`

  const wbRels =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>` +
    `</Relationships>`

  return zipStore([
    { name: '[Content_Types].xml', data: Buffer.from(contentTypes, 'utf8') },
    { name: '_rels/.rels', data: Buffer.from(rels, 'utf8') },
    { name: 'xl/workbook.xml', data: Buffer.from(workbook, 'utf8') },
    { name: 'xl/_rels/workbook.xml.rels', data: Buffer.from(wbRels, 'utf8') },
    { name: 'xl/worksheets/sheet1.xml', data: Buffer.from(sheet, 'utf8') },
  ])
}

// Minimaler, abhängigkeitsfreier XLSX-Leser.
// Liest das erste Worksheet (xl/worksheets/sheet1.xml) als Matrix von Strings.
// Reicht für einfache Mitglieder-Exporte (Texte, Zahlen, Shared Strings).

type ZipEntry = { method: number; compSize: number; localOffset: number }

function readZip(buf: Buffer): Map<string, Buffer> {
  // End of Central Directory finden
  let eocd = -1
  for (let i = buf.length - 22; i >= 0 && i > buf.length - 22 - 65557; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break }
  }
  if (eocd < 0) throw new Error('Keine gültige XLSX-Datei (EOCD fehlt).')
  const total = buf.readUInt16LE(eocd + 10)
  let p = buf.readUInt32LE(eocd + 16)

  const entries = new Map<string, ZipEntry>()
  for (let n = 0; n < total; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break
    const method = buf.readUInt16LE(p + 10)
    const compSize = buf.readUInt32LE(p + 20)
    const fnameLen = buf.readUInt16LE(p + 28)
    const extraLen = buf.readUInt16LE(p + 30)
    const commentLen = buf.readUInt16LE(p + 32)
    const localOffset = buf.readUInt32LE(p + 42)
    const name = buf.toString('utf8', p + 46, p + 46 + fnameLen)
    entries.set(name, { method, compSize, localOffset })
    p += 46 + fnameLen + extraLen + commentLen
  }

  const out = new Map<string, Buffer>()
  for (const [name, e] of entries) {
    const lho = e.localOffset
    if (buf.readUInt32LE(lho) !== 0x04034b50) continue
    const lfnameLen = buf.readUInt16LE(lho + 26)
    const lextraLen = buf.readUInt16LE(lho + 28)
    const dataStart = lho + 30 + lfnameLen + lextraLen
    const raw = buf.subarray(dataStart, dataStart + e.compSize)
    out.set(name, e.method === 8 ? inflateRawSync(raw) : Buffer.from(raw))
  }
  return out
}

function unescapeXml(s: string): string {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&amp;/g, '&')
}

function colToIndex(ref: string): number {
  const m = ref.match(/^([A-Z]+)/)
  if (!m) return 0
  let idx = 0
  for (const ch of m[1]) idx = idx * 26 + (ch.charCodeAt(0) - 64)
  return idx - 1
}

export function readXlsxFirstSheet(buf: Buffer): string[][] {
  const files = readZip(buf)

  // Shared Strings
  const shared: string[] = []
  const ssBuf = files.get('xl/sharedStrings.xml')
  if (ssBuf) {
    const xml = ssBuf.toString('utf8')
    const siRe = /<si\b[^>]*>([\s\S]*?)<\/si>/g
    let m: RegExpExecArray | null
    while ((m = siRe.exec(xml))) {
      const tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/g
      let t: RegExpExecArray | null
      let s = ''
      while ((t = tRe.exec(m[1]))) s += t[1]
      shared.push(unescapeXml(s))
    }
  }

  // erstes Sheet
  const sheetName =
    [...files.keys()].find((k) => /^xl\/worksheets\/sheet1\.xml$/.test(k)) ??
    [...files.keys()].find((k) => /^xl\/worksheets\/.+\.xml$/.test(k))
  if (!sheetName) throw new Error('Kein Arbeitsblatt gefunden.')
  const xml = files.get(sheetName)!.toString('utf8')

  const rows: string[][] = []
  const rowRe = /<row\b[^>]*>([\s\S]*?)<\/row>/g
  let r: RegExpExecArray | null
  while ((r = rowRe.exec(xml))) {
    const cells: string[] = []
    const cellRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g
    let c: RegExpExecArray | null
    while ((c = cellRe.exec(r[1]))) {
      const attrs = c[1] || ''
      const body = c[2] || ''
      const refM = attrs.match(/\br="([A-Z]+\d+)"/)
      const idx = refM ? colToIndex(refM[1]) : cells.length
      const tM = attrs.match(/\bt="([^"]+)"/)
      const type = tM ? tM[1] : ''
      let val = ''
      if (type === 's') {
        const v = body.match(/<v[^>]*>([\s\S]*?)<\/v>/)
        if (v) val = shared[parseInt(v[1], 10)] ?? ''
      } else if (type === 'inlineStr') {
        const tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/g
        let t: RegExpExecArray | null
        while ((t = tRe.exec(body))) val += t[1]
        val = unescapeXml(val)
      } else {
        const v = body.match(/<v[^>]*>([\s\S]*?)<\/v>/)
        if (v) val = unescapeXml(v[1])
      }
      while (cells.length < idx) cells.push('')
      cells[idx] = val
    }
    rows.push(cells)
  }
  return rows
}
