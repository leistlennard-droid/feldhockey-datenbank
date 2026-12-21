// Formations-Templates für die Spieltag-Aufstellung.
// x/y in Prozent des Spielfelds (y=0 oben = Angriff, y=100 unten = eigenes Tor).

export type Slot = { group: 'GK' | 'DEF' | 'MID' | 'FWD'; label: string; x: number; y: number }

// Feldhockey: 8 Feldspieler + TW — wählbare Grundordnung
const FELD_3_2_3: Slot[] = [
  { group: 'GK', label: 'TW', x: 50, y: 90 },
  { group: 'DEF', label: 'IV', x: 20, y: 72 },
  { group: 'DEF', label: 'IV', x: 50, y: 76 },
  { group: 'DEF', label: 'IV', x: 80, y: 72 },
  { group: 'MID', label: 'MF', x: 33, y: 50 },
  { group: 'MID', label: 'MF', x: 67, y: 50 },
  { group: 'FWD', label: 'AS', x: 20, y: 22 },
  { group: 'FWD', label: 'MS', x: 50, y: 15 },
  { group: 'FWD', label: 'AS', x: 80, y: 22 },
]

const FELD_4_2_2: Slot[] = [
  { group: 'GK', label: 'TW', x: 50, y: 90 },
  { group: 'DEF', label: 'AV', x: 12, y: 72 },
  { group: 'DEF', label: 'IV', x: 38, y: 77 },
  { group: 'DEF', label: 'IV', x: 62, y: 77 },
  { group: 'DEF', label: 'AV', x: 88, y: 72 },
  { group: 'MID', label: 'MF', x: 33, y: 50 },
  { group: 'MID', label: 'MF', x: 67, y: 50 },
  { group: 'FWD', label: 'ST', x: 35, y: 22 },
  { group: 'FWD', label: 'ST', x: 65, y: 22 },
]

// Feldhockey Großfeld: 10 Feldspieler + TW — 4-3-3
const FELD11_4_3_3: Slot[] = [
  { group: 'GK', label: 'TW', x: 50, y: 92 },
  { group: 'DEF', label: 'AV', x: 14, y: 76 },
  { group: 'DEF', label: 'IV', x: 38, y: 79 },
  { group: 'DEF', label: 'IV', x: 62, y: 79 },
  { group: 'DEF', label: 'AV', x: 86, y: 76 },
  { group: 'MID', label: 'MF', x: 25, y: 52 },
  { group: 'MID', label: 'MF', x: 50, y: 54 },
  { group: 'MID', label: 'MF', x: 75, y: 52 },
  { group: 'FWD', label: 'AS', x: 18, y: 22 },
  { group: 'FWD', label: 'MS', x: 50, y: 16 },
  { group: 'FWD', label: 'AS', x: 82, y: 22 },
]

// Feldhockey Großfeld: 10 Feldspieler + TW — 4-4-2
const FELD11_4_4_2: Slot[] = [
  { group: 'GK', label: 'TW', x: 50, y: 92 },
  { group: 'DEF', label: 'AV', x: 14, y: 76 },
  { group: 'DEF', label: 'IV', x: 38, y: 79 },
  { group: 'DEF', label: 'IV', x: 62, y: 79 },
  { group: 'DEF', label: 'AV', x: 86, y: 76 },
  { group: 'MID', label: 'AM', x: 14, y: 50 },
  { group: 'MID', label: 'MF', x: 38, y: 54 },
  { group: 'MID', label: 'MF', x: 62, y: 54 },
  { group: 'MID', label: 'AM', x: 86, y: 50 },
  { group: 'FWD', label: 'ST', x: 36, y: 20 },
  { group: 'FWD', label: 'ST', x: 64, y: 20 },
]

// Hallenhockey: 5 Feldspieler + TW
const HALLE_TPL: Slot[] = [
  { group: 'GK', label: 'TW', x: 50, y: 88 },
  { group: 'DEF', label: 'AB', x: 30, y: 66 },
  { group: 'DEF', label: 'AB', x: 70, y: 66 },
  { group: 'MID', label: 'MF', x: 50, y: 46 },
  { group: 'FWD', label: 'ST', x: 30, y: 22 },
  { group: 'FWD', label: 'ST', x: 70, y: 22 },
]

// Feldhockey klein: 6 Feldspieler + TW (3 Verteidiger, 3 Stürmer)
const FELD6_3_3: Slot[] = [
  { group: 'GK', label: 'TW', x: 50, y: 90 },
  { group: 'DEF', label: 'AB', x: 22, y: 70 },
  { group: 'DEF', label: 'IV', x: 50, y: 74 },
  { group: 'DEF', label: 'AB', x: 78, y: 70 },
  { group: 'FWD', label: 'AS', x: 22, y: 24 },
  { group: 'FWD', label: 'MS', x: 50, y: 18 },
  { group: 'FWD', label: 'AS', x: 78, y: 24 },
]

export type LineupMode = 'FELD' | 'FELD11' | 'HALLE' | 'FELD6'

export const FELD_FORMATIONS: Record<string, Slot[]> = {
  '3-2-3': FELD_3_2_3,
  '4-2-2': FELD_4_2_2,
}
export const FELD11_FORMATIONS: Record<string, Slot[]> = {
  '4-3-3': FELD11_4_3_3,
  '4-4-2': FELD11_4_4_2,
}
export const FELD6_FORMATIONS: Record<string, Slot[]> = {
  '3-3': FELD6_3_3,
}

export const FELD_FORMATION_OPTIONS = Object.keys(FELD_FORMATIONS)
export const FELD11_FORMATION_OPTIONS = Object.keys(FELD11_FORMATIONS)
export const FELD6_FORMATION_OPTIONS = Object.keys(FELD6_FORMATIONS)

export function defaultFormation(mode: LineupMode): string {
  if (mode === 'HALLE') return 'HALLE'
  if (mode === 'FELD11') return '4-3-3'
  if (mode === 'FELD6') return '3-3'
  return '3-2-3'
}

// Wählbare Grundordnungen je Modus (Halle = fix)
export function formationOptions(mode: LineupMode): string[] {
  if (mode === 'FELD11') return FELD11_FORMATION_OPTIONS
  if (mode === 'FELD6') return FELD6_FORMATION_OPTIONS
  if (mode === 'FELD') return FELD_FORMATION_OPTIONS
  return []
}

// Liefert das Slot-Template für Modus + Grundordnung.
export function getFormation(mode: LineupMode, formation?: string | null): Slot[] {
  if (mode === 'HALLE') return HALLE_TPL
  if (mode === 'FELD11') return FELD11_FORMATIONS[formation ?? '4-3-3'] ?? FELD11_4_3_3
  if (mode === 'FELD6') return FELD6_FORMATIONS[formation ?? '3-3'] ?? FELD6_3_3
  return FELD_FORMATIONS[formation ?? '3-2-3'] ?? FELD_3_2_3
}

export const LINEUP_MODES = [
  ['FELD', 'Feldhockey (8 + TW)'],
  ['FELD11', 'Feldhockey Großfeld (10 + TW)'],
  ['FELD6', 'Feldhockey klein (6 + TW)'],
  ['HALLE', 'Hallenhockey (5 + TW)'],
] as const

export function lineupModeLabel(mode: string): string {
  return LINEUP_MODES.find(([v]) => v === mode)?.[1] ?? mode
}

// Spielfeld-Markierungen: Halle = Hallen-/Handballformat, sonst Feldhockey
export function pitchVariant(mode: LineupMode): 'feld' | 'halle' {
  return mode === 'HALLE' ? 'halle' : 'feld'
}

// Soll-Größe der Bank je Modus (nur Hinweis/Anzeige)
export const BENCH_SIZE: Record<LineupMode, number> = { FELD: 5, FELD11: 7, HALLE: 6, FELD6: 7 }

// Taktische Rollen für Mittelfeld/Sturm (pro Slot wählbar)
export const LINEUP_ROLES: { key: string; label: string }[] = [
  { key: '6', label: '6er' },
  { key: '8', label: '8er' },
  { key: '10', label: '10er' },
  { key: 'TS', label: 'Tiefer Stürmer' },
  { key: 'FREI', label: 'Frei (def.)' },
]

export function roleLabel(k: string | null | undefined): string {
  if (!k) return ''
  return LINEUP_ROLES.find((r) => r.key === k)?.label ?? ''
}

// Rolle für Verteidigung, Mittelfeld und Sturm wählbar (nicht TW)
export function slotHasRole(group: Slot['group']): boolean {
  return group === 'DEF' || group === 'MID' || group === 'FWD'
}

// Farben für Wechsel-Gruppen (gleiche Farbe = tauschen miteinander)
export const SWAP_COLORS: { key: string; hex: string }[] = [
  { key: '1', hex: '#e23b3b' },
  { key: '2', hex: '#2f6fdb' },
  { key: '3', hex: '#1f9d57' },
  { key: '4', hex: '#e0922f' },
  { key: '5', hex: '#8a4fd0' },
  { key: '6', hex: '#1aa1a1' },
]

export function colorHex(key: string | null | undefined): string | null {
  if (!key) return null
  return SWAP_COLORS.find((c) => c.key === key)?.hex ?? null
}

// none → 1 → 2 → … → 6 → none
export function nextColor(cur: string | null | undefined): string {
  if (!cur) return SWAP_COLORS[0].key
  const i = SWAP_COLORS.findIndex((c) => c.key === cur)
  return i < 0 || i === SWAP_COLORS.length - 1 ? '' : SWAP_COLORS[i + 1].key
}

const RANK: Record<string, number> = { GK: 0, IV: 1, AV: 2, V: 2, MID: 3, MS: 4, AS: 5, ST: 5 }

export type SquadPlayer = {
  id: string
  name: string
  jersey: number | null
  position: string
  isCaptain: boolean
  subTeam?: string | null
}

// Verteilt den Kader automatisch auf das Template (TW zuerst, dann nach Position
// sortiert von hinten nach vorne). Rest landet auf der Bank.
export function autoAssign(
  squad: SquadPlayer[],
  tpl: Slot[],
): { slots: (string | null)[]; bench: string[] } {
  const sorted = [...squad].sort((a, b) => (RANK[a.position] ?? 9) - (RANK[b.position] ?? 9))
  const slots: (string | null)[] = tpl.map(() => null)

  const gkIdx = tpl.findIndex((s) => s.group === 'GK')
  const gkPlayer = sorted.find((p) => p.position === 'GK')
  const used = new Set<string>()
  if (gkPlayer && gkIdx >= 0) {
    slots[gkIdx] = gkPlayer.id
    used.add(gkPlayer.id)
  }
  const q = sorted.filter((p) => !used.has(p.id))
  for (let i = 0; i < tpl.length; i++) {
    if (slots[i]) continue
    const next = q.shift()
    if (!next) break
    slots[i] = next.id
    used.add(next.id)
  }
  const bench = squad.filter((p) => !used.has(p.id)).map((p) => p.id)
  return { slots, bench }
}
