import { z } from 'zod'
import { AGREEMENT_OWNER_VALUES, COACH_TALK_KIND_VALUES } from '@/lib/labels'

// Zod-Schemata für Gespräche und Vereinbarungen im Trainer-Bereich
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Bitte ein gültiges Datum wählen.')

export const AgreementSchema = z.object({
  text: z.string().trim().min(1, 'Bitte die Vereinbarung beschreiben.').max(2000),
  owner: z.enum(AGREEMENT_OWNER_VALUES).default('BOTH'),
  dueDate: day.nullable().optional(),
})

export const TalkSchema = z.object({
  date: day,
  kind: z.enum(COACH_TALK_KIND_VALUES),
  participants: z.string().trim().max(500).nullable().optional(),
  summary: z.string().trim().min(1, 'Bitte den Inhalt des Gesprächs eintragen.').max(20000),
})

// Heutiger Tag in Deutschland als yyyy-mm-dd (der Server läuft in UTC)
export function todayBerlin(): string {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' })
}
