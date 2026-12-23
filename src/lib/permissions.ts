import { cache } from 'react'
import { prisma } from '@/lib/prisma'
import { getSession, isAdmin, type Session, type Role } from '@/lib/session'
import { getTeams } from '@/lib/team'

// Bereiche, deren Zugriff je Rolle konfigurierbar ist
export const AREAS = [
  { key: 'KADER', label: 'Kader & Spielerprofile' },
  { key: 'MEDICAL', label: 'Verletzungen & medizinische Daten' },
  { key: 'CONVERSATIONS', label: 'Gespräche' },
  { key: 'SCOUTING', label: 'Scouting' },
  { key: 'TRAINING', label: 'Training & Athletik' },
  { key: 'WECHSELPLAN', label: 'Wechselplan & Ecken-Jobs' },
  { key: 'FRAGEBOGEN', label: 'Befinden & Belastung (Fragebögen)' },
] as const

export type AreaKey = (typeof AREAS)[number]['key']
export const AREA_KEYS = AREAS.map((a) => a.key) as AreaKey[]

// Rollen, die konfiguriert werden können (Admin ist immer voll berechtigt)
export const CONFIGURABLE_ROLES: { role: Role; label: string }[] = [
  { role: 'COACH', label: 'Trainer' },
  { role: 'PHYSIO', label: 'Physio' },
  { role: 'VIEWER', label: 'Nur-Lesen' },
]

export type Perm = { view: boolean; edit: boolean }
export type AreaPerms = Record<AreaKey, Perm>

const FULL: Perm = { view: true, edit: true }
const VIEW_ONLY: Perm = { view: true, edit: false }
const NONE: Perm = { view: false, edit: false }

// Defaults = heutiges Verhalten (canEdit: ADMIN/COACH/PHYSIO, canMedical: ADMIN/PHYSIO).
// Dadurch ändert sich nichts, bis der Admin die Rechte aktiv anpasst.
// WECHSELPLAN: nur Trainer + Admin (Physio/Nur-Lesen sehen nichts; ATHLETIC fällt auf VIEWER).
export const DEFAULT_PERMS: Record<Role, AreaPerms> = {
  ADMIN: { KADER: FULL, MEDICAL: FULL, CONVERSATIONS: FULL, SCOUTING: FULL, TRAINING: FULL, WECHSELPLAN: FULL, FRAGEBOGEN: FULL },
  COACH: { KADER: FULL, MEDICAL: NONE, CONVERSATIONS: FULL, SCOUTING: FULL, TRAINING: FULL, WECHSELPLAN: FULL, FRAGEBOGEN: FULL },
  PHYSIO: { KADER: FULL, MEDICAL: FULL, CONVERSATIONS: FULL, SCOUTING: FULL, TRAINING: FULL, WECHSELPLAN: NONE, FRAGEBOGEN: VIEW_ONLY },
  VIEWER: { KADER: VIEW_ONLY, MEDICAL: NONE, CONVERSATIONS: VIEW_ONLY, SCOUTING: VIEW_ONLY, TRAINING: VIEW_ONLY, WECHSELPLAN: NONE, FRAGEBOGEN: NONE },
}

function cloneDefaults(): Record<Role, AreaPerms> {
  const out = {} as Record<Role, AreaPerms>
  for (const role of Object.keys(DEFAULT_PERMS) as Role[]) {
    out[role] = {} as AreaPerms
    for (const area of AREA_KEYS) out[role][area] = { ...DEFAULT_PERMS[role][area] }
  }
  return out
}

// Volle Matrix (Defaults, mit DB-Overrides) — pro Request gecached.
export const loadPermMatrix = cache(async (): Promise<Record<Role, AreaPerms>> => {
  const matrix = cloneDefaults()
  try {
    const rows = await prisma.rolePermission.findMany()
    for (const r of rows) {
      const role = r.role as Role
      const area = r.area as AreaKey
      if (matrix[role] && AREA_KEYS.includes(area)) {
        matrix[role][area] = { view: r.canView, edit: r.canEdit }
      }
    }
  } catch {
    // Falls die Tabelle (noch) fehlt: Defaults nutzen.
  }
  return matrix
})

export function effectivePerms(session: Session | null, matrix: Record<Role, AreaPerms>): AreaPerms {
  if (!session) {
    const empty = {} as AreaPerms
    for (const a of AREA_KEYS) empty[a] = { ...NONE }
    return empty
  }
  if (session.role === 'ADMIN') {
    const full = {} as AreaPerms
    for (const a of AREA_KEYS) full[a] = { ...FULL }
    return full
  }
  return matrix[session.role] ?? DEFAULT_PERMS.VIEWER
}

// Effektive Rechte der aktuellen Session (Server-Komponenten & API-Routen).
export async function getPerms(): Promise<AreaPerms> {
  const matrix = await loadPermMatrix()
  return effectivePerms(getSession(), matrix)
}

export async function canView(area: AreaKey): Promise<boolean> {
  return (await getPerms())[area].view
}
export async function canEditArea(area: AreaKey): Promise<boolean> {
  return (await getPerms())[area].edit
}

// Navigations-Zuordnung: welcher Bereich blendet welche Links aus
export const AREA_HREFS: Record<AreaKey, string[]> = {
  // Verletzungs-Übersicht zählt zur Kader-Sicht; nur die Diagnose ist medizinisch (MEDICAL).
  KADER: ['/', '/development', '/compare', '/injuries', '/availability'],
  MEDICAL: [],
  CONVERSATIONS: ['/conversations'],
  SCOUTING: ['/scouting', '/trainer'],
  TRAINING: ['/training', '/training/uebungen', '/athletic'],
  WECHSELPLAN: ['/wechselplan'],
  FRAGEBOGEN: ['/befinden'],
}

// Hrefs, die für die aktuelle Session ausgeblendet werden sollen (keine Sicht)
export async function hiddenNavHrefs(): Promise<string[]> {
  const perms = await getPerms()
  const hidden: string[] = []
  for (const area of AREA_KEYS) {
    if (!perms[area].view) hidden.push(...AREA_HREFS[area])
  }
  // Trainer-Bereich: nur wer ihn auch sehen darf (Admins immer, um ihn einzurichten)
  const s = getSession()
  if (!isAdmin(s) && !hidden.includes('/trainer')) {
    const teams = await getTeams()
    if (!teams.some((t) => t.kind === 'STAFF' && !t.archived)) hidden.push('/trainer')
  }
  return hidden
}
