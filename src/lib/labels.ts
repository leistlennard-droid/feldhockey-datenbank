export function calculateAge(birthDate: Date | string): number {
  const birth = typeof birthDate === 'string' ? new Date(birthDate) : birthDate
  const today = new Date()
  let age = today.getFullYear() - birth.getFullYear()
  const m = today.getMonth() - birth.getMonth()
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--
  return age
}

export function formatDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

// Zentrale Positions-Definition (Single Source) — Wert, Langname, Kürzel
export const POSITION_VALUES = ['GK', 'IV', 'AV', 'V', 'MID', 'MS', 'AS', 'ST', 'UNKNOWN'] as const
export const POSITIONS: { value: string; label: string; short: string }[] = [
  { value: 'GK', label: 'Torhüter', short: 'TW' },
  { value: 'IV', label: 'Innenverteidiger', short: 'IV' },
  { value: 'AV', label: 'Außenverteidiger', short: 'AV' },
  { value: 'V', label: 'Verteidiger', short: 'V' },
  { value: 'MID', label: 'Mittelfeld', short: 'MF' },
  { value: 'MS', label: 'Mittelsturm', short: 'MS' },
  { value: 'AS', label: 'Außensturm', short: 'AS' },
  { value: 'ST', label: 'Stürmer', short: 'ST' },
  { value: 'UNKNOWN', label: 'unklar (?)', short: '?' },
]
const POS_LABEL = Object.fromEntries(POSITIONS.map((p) => [p.value, p.label]))
const POS_SHORT = Object.fromEntries(POSITIONS.map((p) => [p.value, p.short]))

export function positionLabel(pos: string): string {
  return POS_LABEL[pos] || pos
}

export function positionShort(pos: string): string {
  return POS_SHORT[pos] || pos
}

export function statusLabel(status: string): string {
  const map: Record<string, string> = {
    AVAILABLE: 'verfügbar',
    INJURED: 'verletzt',
    ILL: 'krank',
    RETURNING: 'Aufbau',
    SUSPENDED: 'gesperrt',
    INACTIVE: 'inaktiv',
  }
  return map[status] || status
}

export function moodLabel(mood: string): string {
  const map: Record<string, string> = {
    POSITIVE: 'positiv',
    NEUTRAL: 'neutral',
    TENSE: 'angespannt',
    CRITICAL: 'kritisch',
  }
  return map[mood] || mood
}

export function topicLabel(topic: string): string {
  const map: Record<string, string> = {
    SEASON_REVIEW: 'Saison-Review',
    GAME_ANALYSIS: 'Spielanalyse',
    PERSONAL: 'Persönlich',
    INJURY: 'Verletzung',
    CAREER: 'Karriere',
    TEAM_DYNAMICS: 'Teamdynamik',
    PERFORMANCE: 'Leistung',
    OTHER: 'Sonstiges',
  }
  return map[topic] || topic
}

// Zentrale Listen für Gesprächs-Formulare (Single Source)
export const CONVERSATION_TOPICS = [
  ['SEASON_REVIEW', 'Saison-Review'],
  ['GAME_ANALYSIS', 'Spielanalyse'],
  ['PERSONAL', 'Persönlich'],
  ['INJURY', 'Verletzung'],
  ['CAREER', 'Karriere'],
  ['TEAM_DYNAMICS', 'Teamdynamik'],
  ['PERFORMANCE', 'Leistung'],
  ['OTHER', 'Sonstiges'],
] as const

export const CONVERSATION_MOODS = [
  ['POSITIVE', 'positiv'],
  ['NEUTRAL', 'neutral'],
  ['TENSE', 'angespannt'],
  ['CRITICAL', 'kritisch'],
] as const

// Farbpunkt je Stimmung (für Listen-Anzeige)
export const moodDotClass: Record<string, string> = {
  POSITIVE: 'bg-success',
  NEUTRAL: 'bg-warn',
  TENSE: 'bg-warn',
  CRITICAL: 'bg-danger',
}

export function testTypeLabel(t: string): string {
  const map: Record<string, string> = {
    SPRINT_10M: '10 m Sprint',
    SPRINT_30M: '30 m Sprint',
    FLYING_20M: 'Fliegende 20 m',
    AGILITY_505: '505-Test',
    AGILITY_ILLINOIS: 'Illinois Agility',
    AGILITY_T_TEST: 'T-Test',
    CHANGE_OF_DIRECTION: 'Richtungswechsel',
    YOYO_IR1: 'Yo-Yo IR1',
    YOYO_IR2: 'Yo-Yo IR2',
    IFT_30_15: '30-15 IFT',
    CMJ: 'CMJ',
    SQUAT_JUMP: 'Squat Jump',
    STANDING_LONG_JUMP: 'Standweitsprung',
    SQUAT_1RM: 'Squat 1RM',
    BENCH_1RM: 'Bench 1RM',
    ROTATION_THROW_R: 'Rotationswurf re.',
    ROTATION_THROW_L: 'Rotationswurf li.',
    SHOT_SPEED_FLICK: 'Drag-Flick Speed',
    SHOT_SPEED_HIT: 'Schlag/Schlenz Speed',
    PASS_ACCURACY: 'Pass-Genauigkeit',
    CUSTOM: 'Custom',
  }
  return map[t] || t
}

// Kanonische Athletik-Testbatterie — NUR diese Tests werden in der Athletik-UI verwendet.
// `better` steuert, welche Richtung als Verbesserung gilt (für Hervorhebung/Sortierung).
export type AthleticTestDef = {
  type: string
  label: string
  unit: string
  better: 'lower' | 'higher'
}

export const ATHLETIC_TESTS: AthleticTestDef[] = [
  { type: 'IFT_30_15', label: '30-15 IFT', unit: 'km/h', better: 'higher' },
  { type: 'SPRINT_10M', label: '10 m Sprint', unit: 's', better: 'lower' },
  { type: 'SPRINT_30M', label: '30 m Sprint', unit: 's', better: 'lower' },
  { type: 'CHANGE_OF_DIRECTION', label: 'Richtungswechsel', unit: 's', better: 'lower' },
  { type: 'ROTATION_THROW_R', label: 'Rotationswurf re.', unit: 'm', better: 'higher' },
  { type: 'ROTATION_THROW_L', label: 'Rotationswurf li.', unit: 'm', better: 'higher' },
  { type: 'STANDING_LONG_JUMP', label: 'Standweitsprung', unit: 'cm', better: 'higher' },
]

export const ATHLETIC_TEST_TYPES = ATHLETIC_TESTS.map((t) => t.type)
export const ATHLETIC_UNITS: Record<string, string> = Object.fromEntries(
  ATHLETIC_TESTS.map((t) => [t.type, t.unit]),
)
export const ATHLETIC_BETTER: Record<string, 'lower' | 'higher'> = Object.fromEntries(
  ATHLETIC_TESTS.map((t) => [t.type, t.better]),
)

// Beim Athletiktest gibt es immer 2 Versuche — der bessere zählt
// (je nach Test der niedrigere bzw. höhere Wert).
export function bestAttempt(
  vals: (number | null | undefined)[],
  better: 'lower' | 'higher',
): number | null {
  const xs = vals.filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
  if (xs.length === 0) return null
  return better === 'lower' ? Math.min(...xs) : Math.max(...xs)
}

// Notiz, die beide Versuche dokumentiert (nur wenn >1 Versuch vorliegt).
export function attemptsNote(vals: (number | null | undefined)[]): string | null {
  const xs = vals.filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
  return xs.length > 1 ? `Versuche: ${xs.join(' / ')}` : null
}

// Tage von heute bis zu einem Datum (negativ = in der Vergangenheit).
export function daysUntil(date: Date | string): number {
  const d = typeof date === 'string' ? new Date(date) : date
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const target = new Date(d)
  target.setHours(0, 0, 0, 0)
  return Math.round((target.getTime() - today.getTime()) / 86_400_000)
}

// Lesbarer Hinweis zur Status-Dauer, z.B. bei Verletzung.
// Gibt null zurück, wenn kein Enddatum gesetzt ist oder Status = verfügbar.
export function statusUntilLabel(
  status: string,
  statusUntil: Date | string | null | undefined,
): string | null {
  if (status === 'AVAILABLE' || status === 'INACTIVE' || !statusUntil) return null
  const days = daysUntil(statusUntil)
  if (days > 1) return `zurück ab ${formatDate(statusUntil)} · noch ${days} Tage`
  if (days === 1) return `zurück ab ${formatDate(statusUntil)} · noch 1 Tag`
  if (days === 0) return `Rückkehr heute geplant (${formatDate(statusUntil)})`
  return `Rückkehr überfällig seit ${formatDate(statusUntil)} (${-days} Tage)`
}

export function scoutingStatusLabel(s: string): string {
  const map: Record<string, string> = {
    OBSERVING: 'Beobachten',
    CONTACT: 'Kontakt',
    TALKING: 'Gespräch',
    OFFER_MADE: 'Angebot',
    SIGNED: 'Verpflichtet',
    REJECTED: 'Abgelehnt',
    ARCHIVED: 'Archiviert',
  }
  return map[s] || s
}

export function initials(first: string, last: string): string {
  return `${first[0] ?? ''}${last[0] ?? ''}`.toUpperCase()
}

export function occasionLabel(t: string): string {
  const map: Record<string, string> = {
    TESTSPIEL: 'Testspiel',
    LIGASPIEL: 'Ligaspiel',
    ALLGEMEIN: 'allgemeiner Eindruck',
  }
  return map[t] || t
}

// ---- Scouting / Big Board ----

export const SCOUTING_TIERS = [
  ['SOFORT', 'Sofort'],
  ['PERSPEKTIVE', 'Perspektive'],
  ['BEOBACHTEN', 'Beobachten'],
] as const

export function scoutingTierLabel(t: string | null | undefined): string {
  if (!t) return '—'
  return SCOUTING_TIERS.find(([v]) => v === t)?.[1] ?? t
}

export const SCOUTING_PRIORITIES: [number, string][] = [
  [1, 'hoch'],
  [2, 'mittel'],
  [3, 'niedrig'],
]

export function scoutingPriorityLabel(p: number | null | undefined): string {
  return SCOUTING_PRIORITIES.find(([v]) => v === p)?.[1] ?? '—'
}

// Bewertungsraster je Report (DFB-/Profi-artige Kategorien)
export const SCOUTING_CATEGORIES = [
  ['sTechnique', 'Technik'],
  ['sTactics', 'Taktik / Spiel-IQ'],
  ['sAthletic', 'Athletik'],
  ['sMentality', 'Persönlichkeit'],
  ['sGame', 'Tor-/Defensivgefahr'],
] as const

// ---- Trainer-Scouting (Mannschaft mit kind = STAFF) ----

export const COACH_ROLES = [
  ['HEAD', 'Cheftrainer/in'],
  ['ASSISTANT', 'Co-Trainer/in'],
  ['GOALKEEPING', 'Torwarttrainer/in'],
  ['ATHLETIC', 'Athletiktrainer/in'],
  ['YOUTH', 'Jugendtrainer/in'],
  ['OTHER', 'Sonstige'],
] as const
export const COACH_ROLE_VALUES = ['HEAD', 'ASSISTANT', 'GOALKEEPING', 'ATHLETIC', 'YOUTH', 'OTHER'] as const

export function coachRoleLabel(r: string | null | undefined): string {
  if (!r) return '—'
  return COACH_ROLES.find(([v]) => v === r)?.[1] ?? r
}

// Mannschaften eines Trainers: Namen als Kommaliste in ScoutingTarget.targetTeam
// (bewusst Namen statt IDs, damit sie den Saisonwechsel überstehen)
export function splitSquads(v: string | null | undefined): string[] {
  return Array.from(new Set((v ?? '').split(',').map((s) => s.trim()).filter(Boolean)))
}
export function joinSquads(list: string[]): string {
  return Array.from(new Set(list)).join(', ')
}

// Bewertungsraster je Trainer-Bericht
export const COACH_CATEGORIES = [
  ['cTraining', 'Trainingsgestaltung'],
  ['cTactics', 'Taktik / Spielidee'],
  ['cCoaching', 'Coaching im Spiel'],
  ['cLeadership', 'Führung / Auftreten'],
  ['cCommunication', 'Kommunikation'],
  ['cDevelopment', 'Spielerentwicklung'],
  ['cFit', 'Passung zum Verein'],
] as const

export const COACH_OCCASIONS = [
  ['TRAINING', 'Training beobachtet'],
  ['GAME', 'Spiel beobachtet'],
  ['TALK', 'Gespräch'],
  ['TRIAL', 'Probetraining bei uns'],
  ['REFERENCE', 'Referenz eingeholt'],
] as const
export const COACH_OCCASION_VALUES = ['TRAINING', 'GAME', 'TALK', 'TRIAL', 'REFERENCE'] as const

export function coachOccasionLabel(o: string | null | undefined): string {
  if (!o) return ''
  return COACH_OCCASIONS.find(([v]) => v === o)?.[1] ?? o
}

// Gespräche und Vereinbarungen im Trainer-Bereich
export const COACH_TALK_KINDS = [
  ['INTERVIEW', 'Kennenlernen / Bewerbung'],
  ['GOALS', 'Zielgespräch'],
  ['FEEDBACK', 'Feedback'],
  ['CONTRACT', 'Vertrag / Konditionen'],
  ['CONFLICT', 'Konflikt / Klärung'],
  ['OTHER', 'Sonstiges'],
] as const
export const COACH_TALK_KIND_VALUES = ['INTERVIEW', 'GOALS', 'FEEDBACK', 'CONTRACT', 'CONFLICT', 'OTHER'] as const

export function coachTalkKindLabel(k: string): string {
  return COACH_TALK_KINDS.find(([v]) => v === k)?.[1] ?? k
}

export const AGREEMENT_OWNERS = [
  ['CLUB', 'Verein'],
  ['COACH', 'Trainer/in'],
  ['BOTH', 'Beide'],
] as const
export const AGREEMENT_OWNER_VALUES = ['CLUB', 'COACH', 'BOTH'] as const

export function agreementOwnerLabel(o: string): string {
  return AGREEMENT_OWNERS.find(([v]) => v === o)?.[1] ?? o
}

export const SCOUTING_RECOMMENDATIONS = [
  ['SIGN', 'Verpflichten'],
  ['WATCH', 'Weiter beobachten'],
  ['REJECT', 'Ablehnen'],
] as const

export function scoutingRecommendationLabel(r: string | null | undefined): string {
  if (!r) return '—'
  return SCOUTING_RECOMMENDATIONS.find(([v]) => v === r)?.[1] ?? r
}

// Skill-Bewertung — Single Source (Feldname ↔ Anzeige)
export const SKILL_FIELDS = [
  ['baBag', 'BA/BAG'],
  ['torschuss', 'Torschuss'],
  ['feldschlenzer', 'Feldschlenzer'],
  ['oneVsOne', '1 gg. 1'],
  ['indivDefense', 'indiv. Verteidigen'],
  ['coaching', 'coaching'],
] as const

// Trainingsgruppen (zusätzliche Kategorie neben Unterteam) — Single Source
export const TRAINING_GROUPS = ['TG 1', 'TG 2'] as const

export function seasonTypeLabel(t: string | null | undefined): string {
  if (!t) return ''
  const map: Record<string, string> = { FELD: 'Feld', HALLE: 'Halle' }
  return map[t] || t
}

// Einheitlicher Anzeigename einer Mannschaft. Die Saison ist optional und
// wird nur angehängt, wenn sie gesetzt ist.
export function teamLabel(
  t: { category: string; seasonType: string | null; season?: string | null; name?: string | null },
  opts: { withName?: boolean } = {},
): string {
  const parts = [t.category]
  if (t.seasonType) parts.push(seasonTypeLabel(t.seasonType))
  if (opts.withName && t.name) parts.push(t.name)
  if (t.season) parts.push(t.season)
  return parts.join(' · ')
}

// Strafecken-Rollen: jetzt in der DB (corner_jobs + player_corner_roles), siehe lib/corner.ts

// In der UI angebotene Ausfall-Arten (Single Source)
export const ABSENCE_TYPES = [
  ['INJURY', 'Verletzung'],
  ['ILLNESS', 'Krankheit'],
  ['SUSPENSION', 'Sperre'],
  ['TREATMENT', 'Behandlungsverlauf'],
] as const

// Ausfall-Art → Player.status (Cache, der überall angezeigt wird)
export function absenceToPlayerStatus(type: string): string {
  const map: Record<string, string> = {
    INJURY: 'INJURED',
    ILLNESS: 'ILL',
    SUSPENSION: 'SUSPENDED',
    TREATMENT: 'INJURED',
    PERSONAL: 'INJURED',
    OTHER: 'INJURED',
  }
  return map[type] || 'INJURED'
}

export function absenceTypeLabel(t: string): string {
  const map: Record<string, string> = {
    INJURY: 'Verletzung',
    ILLNESS: 'Krankheit',
    SUSPENSION: 'Sperre',
    TREATMENT: 'Behandlungsverlauf',
    PERSONAL: 'Persönlich',
    OTHER: 'Sonstiges',
  }
  return map[t] || t
}

// Geplante Abwesenheiten (nicht medizinisch)
export const AVAILABILITY_REASONS = [
  ['URLAUB', 'Urlaub'],
  ['LK_FAHRT', 'LK-Fahrt'],
  ['ARBEIT', 'Arbeit'],
  ['SCHULE', 'Schule/Uni'],
  ['SONSTIGES', 'Sonstiges'],
] as const

export function availabilityReasonLabel(r: string): string {
  return AVAILABILITY_REASONS.find(([v]) => v === r)?.[1] ?? r
}

// Körperregionen für Verletzungen (Wiederauftreten-Auswertung)
export const BODY_REGIONS = [
  'Kopf', 'Schulter', 'Arm/Hand', 'Rumpf/Rücken', 'Hüfte/Leiste',
  'Oberschenkel', 'Knie', 'Unterschenkel', 'Sprunggelenk (OSG)', 'Fuß', 'Sonstiges',
] as const

// Körperseite — linkes vs. rechtes Knie usw. sauber trennen
export const BODY_SIDES = [
  ['L', 'links'],
  ['R', 'rechts'],
  ['BEIDE', 'beidseitig'],
] as const

export function bodySideLabel(s: string | null | undefined): string {
  if (!s) return ''
  return BODY_SIDES.find(([v]) => v === s)?.[1] ?? s
}
// Kurzform für Chips: „li." / „re." / „bds."
export function bodySideShort(s: string | null | undefined): string {
  if (s === 'L') return 'li.'
  if (s === 'R') return 're.'
  if (s === 'BEIDE') return 'bds.'
  return ''
}

// ---- Reha / Return-to-Play (Trainer ↔ Physio) ----
export const RTP_STAGES = [
  ['GEMELDET', 'Gemeldet (Physio prüfen)'],
  ['PAUSE', 'Pause'],
  ['REHA_INDIV', 'Reha individuell'],
  ['TEAM_MOD', 'Mannschaftstraining (modifiziert)'],
  ['FULL', 'Volles Training'],
  ['MATCH_FIT', 'Spielfit'],
] as const

export function rtpStageLabel(s: string | null | undefined): string {
  if (!s) return '—'
  return RTP_STAGES.find(([v]) => v === s)?.[1] ?? s
}

// Farbe je Stufe (Ampel für den Trainer)
export function rtpStageClass(s: string | null | undefined): string {
  switch (s) {
    case 'MATCH_FIT':
    case 'FULL':
      return 'pill-success'
    case 'TEAM_MOD':
    case 'REHA_INDIV':
      return 'pill-warn'
    case 'GEMELDET':
    case 'PAUSE':
      return 'pill-danger'
    default:
      return ''
  }
}

// ---- Audit / Änderungsverlauf ----

export function auditFieldLabel(field: string): string {
  const map: Record<string, string> = {
    firstName: 'Vorname',
    lastName: 'Nachname',
    birthDate: 'Geburtsdatum',
    position: 'Position',
    altPosition: 'Alternativposition',
    jerseyNumber: 'Rückennummer',
    subTeam: 'Unterteam',
    trainingGroup: 'Trainingsgruppe',
    phone: 'Handynummer',
    dominantHand: 'Schlaghand',
    stickLength: 'Sticklänge',
    isCaptain: 'Kapitänin',
    status: 'Status',
    statusUntil: 'Rückkehr-Datum',
    statusNote: 'Status-Notiz',
    cornerOffense: 'Eckenjob offensiv',
    cornerDefense: 'Eckenjob defensiv',
    leftReason: 'Austrittsgrund',
    teamId: 'Team',
    extraTeamIds: 'Weitere Mannschaften',
  }
  return map[field] || field
}

// Wandelt den (normalisierten) Audit-Stringwert in eine lesbare Anzeige um.
export function auditValueDisplay(
  field: string,
  value: string | null,
  teams?: Record<string, string>,
): string {
  if (value == null || value === '') return '—'
  switch (field) {
    case 'status':
      return statusLabel(value)
    case 'position':
    case 'altPosition':
      return positionLabel(value)
    case 'dominantHand':
      return value === 'RIGHT' ? 'rechts' : 'links'
    case 'isCaptain':
      return value === 'true' ? 'Kapitänin' : 'keine'
    case 'birthDate':
    case 'statusUntil':
      return formatDate(value)
    case 'jerseyNumber':
      return `#${value}`
    case 'stickLength':
      return `${value}"`
    case 'teamId':
      return teams?.[value] ?? value
    case 'extraTeamIds':
      return value.split(', ').map((id) => teams?.[id] ?? id).join(', ')
    default:
      return value
  }
}

export function scoutingAuditFieldLabel(field: string): string {
  const map: Record<string, string> = {
    firstName: 'Vorname',
    lastName: 'Nachname',
    birthDate: 'Geburtsdatum',
    position: 'Position',
    currentClub: 'Verein',
    teamId: 'Mannschaft',
    status: 'Status',
    fitScore: 'Fit-Score',
    inClub: 'Trainerteam',
    coachRole: 'Rolle',
    license: 'Lizenz',
    targetTeam: 'Mannschaften',
    availableFrom: 'Verfügbar ab',
    contact: 'Kontakt',
    experience: 'Stationen',
    conditions: 'Rahmenbedingungen',
    tier: 'Tier',
    priority: 'Priorität',
    strengths: 'Stärken',
    weaknesses: 'Entwicklungsfelder',
    notes: 'Notizen',
  }
  return map[field] || field
}

export function scoutingAuditValueDisplay(
  field: string,
  value: string | null,
  teams?: Record<string, string>,
): string {
  if (value == null || value === '') return '—'
  switch (field) {
    case 'teamId':
      return teams?.[value] ?? value
    case 'status':
      return scoutingStatusLabel(value)
    case 'position':
      return positionLabel(value)
    case 'birthDate':
      return formatDate(value)
    case 'availableFrom':
      return formatDate(value)
    case 'inClub':
      return value === 'true' ? 'gehört dazu' : 'Kandidat/in'
    case 'coachRole':
      return coachRoleLabel(value)
    case 'tier':
      return scoutingTierLabel(value)
    case 'priority':
      return scoutingPriorityLabel(Number(value))
    default:
      return value
  }
}

// ---- Training / Periodisierung ----

export const PLAN_PHASE_KINDS = [
  ['VORBEREITUNG', 'Vorbereitung'],
  ['AUFBAU', 'Aufbau'],
  ['WETTKAMPF', 'Wettkampf'],
  ['UEBERGANG', 'Übergang'],
] as const

export const PLAN_INTENSITY = [
  ['LOW', 'niedrig'],
  ['MED', 'mittel'],
  ['HIGH', 'hoch'],
] as const

export const PLAN_KEYDATE_TYPES = [
  ['SPIEL', 'Spiel'],
  ['TURNIER', 'Turnier'],
  ['TESTTAG', 'Testtag'],
  ['SONSTIGES', 'Sonstiges'],
] as const

export const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'] as const

export type MicroSlot = { weekday: number; label: string; focus: string; load: number | null }

export const DEFAULT_MICRO_TEMPLATE: MicroSlot[] = [
  { weekday: 1, label: 'Regeneration', focus: '', load: 2 },
  { weekday: 2, label: 'Athletik', focus: '', load: 7 },
  { weekday: 3, label: 'Technik/Taktik', focus: '', load: 6 },
  { weekday: 4, label: 'Spielform', focus: '', load: 7 },
  { weekday: 5, label: 'Aktivierung', focus: '', load: 4 },
  { weekday: 6, label: 'Spiel', focus: '', load: 9 },
  { weekday: 7, label: 'frei', focus: '', load: null },
]

export function planPhaseKindLabel(k: string | null | undefined): string {
  if (!k) return '—'
  return PLAN_PHASE_KINDS.find(([v]) => v === k)?.[1] ?? k
}
export function planIntensityLabel(i: string | null | undefined): string {
  if (!i) return '—'
  return PLAN_INTENSITY.find(([v]) => v === i)?.[1] ?? i
}
export function planKeyDateTypeLabel(t: string | null | undefined): string {
  if (!t) return '—'
  return PLAN_KEYDATE_TYPES.find(([v]) => v === t)?.[1] ?? t
}

// Übungs-Bibliothek
export const EXERCISE_PARTS = ['Aufwärmen', 'Hauptteil', 'Ausklang', 'Sonstiges'] as const
export const EXERCISE_CATEGORIES = [
  'Athletik',
  'Technik',
  'Taktik',
  'Standards',
  'Torschuss',
  'Spielform',
  'Sonstiges',
] as const

// Gedämpfte Mannschaftsfarben (Punkt im Team-Umschalter, Listen, Profil)
export const TEAM_COLORS = [
  '#4A6A8C', '#5B7F5E', '#5B5BA6', '#84577A', '#8A6A3E', '#2E7C7C', '#A0503C', '#6B7280',
] as const
