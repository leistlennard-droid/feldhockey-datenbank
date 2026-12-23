import { cookies } from 'next/headers'
import { prisma } from '@/lib/prisma'
import type { Session, Role } from '@/lib/session'

// Bausteine des Dashboards „Heute“. Reihenfolge hier = Standard-Reihenfolge.
export const WIDGETS = [
  { key: 'ausfaelle', label: 'Ausfälle & Rückkehr', desc: 'Verletzte und Kranke mit Rückkehrdatum, überfällige zuerst' },
  { key: 'befinden', label: 'Befinden & Belastung', desc: 'Auffällige Werte und Schmerzmeldungen aus den Fragebögen' },
  { key: 'woche', label: 'Diese Woche', desc: 'Trainings, Spiele, Abwesenheiten der nächsten 7 Tage' },
  { key: 'zuklaeren', label: 'Zu klären', desc: 'Spielerinnen mit Fahne und Notiz' },
  { key: 'aufgaben', label: 'Aufgaben', desc: 'Eigene und zugewiesene Aufgaben' },
  { key: 'pinnwand', label: 'Trainer-Pinnwand', desc: 'Notizen im Trainerstab mit @-Erwähnung' },
  { key: 'gespraeche', label: 'Gespräche', desc: 'Neueste Gespräche und wer lange keins hatte' },
  { key: 'athletik', label: 'Athletik-Auffälligkeiten', desc: 'Größte Verbesserungen und Verschlechterungen' },
  { key: 'scouting', label: 'Scouting-Neuigkeiten', desc: 'Neue Reports und Statusänderungen' },
  { key: 'geburtstage', label: 'Geburtstage', desc: 'Heute und nächste 7 Tage' },
] as const

export type WidgetKey = (typeof WIDGETS)[number]['key']
export type DashboardLayout = { order: WidgetKey[]; hidden: WidgetKey[] }

const ALL_KEYS = WIDGETS.map((w) => w.key) as WidgetKey[]

// Vorlagen je Rolle (was beim ersten Öffnen sichtbar ist)
const ROLE_VISIBLE: Record<Role, WidgetKey[]> = {
  ADMIN: ['ausfaelle', 'befinden', 'woche', 'zuklaeren', 'aufgaben', 'pinnwand', 'gespraeche', 'athletik', 'scouting', 'geburtstage'],
  COACH: ['ausfaelle', 'befinden', 'woche', 'zuklaeren', 'aufgaben', 'pinnwand', 'gespraeche', 'athletik', 'geburtstage'],
  PHYSIO: ['ausfaelle', 'befinden', 'woche', 'aufgaben', 'pinnwand', 'athletik'],
  VIEWER: ['ausfaelle', 'woche', 'geburtstage'],
}

export function roleTemplate(role: Role): DashboardLayout {
  const visible = ROLE_VISIBLE[role] ?? ROLE_VISIBLE.COACH
  return { order: [...ALL_KEYS], hidden: ALL_KEYS.filter((k) => !visible.includes(k)) }
}

// Gespeichertes Layout bereinigen: unbekannte Keys raus, neue Bausteine hinten anhängen (sichtbar)
export function normalizeLayout(raw: unknown, role: Role): DashboardLayout {
  const tpl = roleTemplate(role)
  if (!raw || typeof raw !== 'object') return tpl
  const r = raw as { order?: unknown; hidden?: unknown }
  const known = new Set<string>(ALL_KEYS)
  const order = (Array.isArray(r.order) ? r.order : []).filter((k): k is WidgetKey => typeof k === 'string' && known.has(k))
  const seen = new Set(order)
  for (const k of ALL_KEYS) if (!seen.has(k)) order.push(k)
  const hidden = (Array.isArray(r.hidden) ? r.hidden : []).filter((k): k is WidgetKey => typeof k === 'string' && known.has(k))
  return { order, hidden }
}

export const DASH_COOKIE = 'hub.dashboard'

// Pro Benutzer in der DB; ohne Benutzerkonto (lokal / Bootstrap) im Cookie
export async function loadLayout(s: Session | null): Promise<DashboardLayout> {
  const role: Role = s?.role ?? 'VIEWER'
  if (s?.uid) {
    const u = await prisma.user.findUnique({ where: { id: s.uid }, select: { dashboardLayout: true } }).catch(() => null)
    if (u) return normalizeLayout(u.dashboardLayout, role)
  }
  const c = cookies().get(DASH_COOKIE)?.value
  if (c) {
    try { return normalizeLayout(JSON.parse(c), role) } catch {}
  }
  return roleTemplate(role)
}
