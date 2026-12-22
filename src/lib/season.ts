// Saisonwechsel Jugend: Altersklassen aus Jahrgängen ableiten.
// Hockey-Jugend: U8, U10, U12, U14, U16, U18 umfassen je zwei Jahrgänge.
// Standardregel (anpassbar über `offset`): in der Saison „2026/27“ spielt U12 mit
// den Jahrgängen 2015 und 2016 (= Startjahr + 1 − 12 und eins jünger).

export const AGE_CLASSES = [8, 10, 12, 14, 16, 18] as const

export type Gender = 'w' | 'm' | ''

// „2025/26“ → 2025; „2026“ → 2026; sonst null
export function seasonStartYear(label: string | null | undefined): number | null {
  if (!label) return null
  const m = label.trim().match(/^(\d{4})/)
  return m ? Number(m[1]) : null
}

export function nextSeasonLabel(label: string | null | undefined): string {
  const y = seasonStartYear(label) ?? new Date().getFullYear()
  const n = y + 1
  return `${n}/${String((n + 1) % 100).padStart(2, '0')}`
}

// Kategorie einer Mannschaft lesen: „wU12.1“, „mU14“, „Mädchen B“, „Damen 1“ …
export function parseCategory(category: string): { gender: Gender; age: number | null; index: number | null } {
  const c = category.trim().replace(/^\d+\.\s*/, '') // „2. Damen“ → „Damen“
  const m = c.match(/^([wmWM])?\s*U\s?(\d{1,2})(?:\s*[.\-]\s*(\d))?/)
  let gender: Gender = ''
  if (m?.[1]) gender = m[1].toLowerCase() as Gender
  else if (/^(damen|mädchen|maedchen|w)/i.test(c)) gender = 'w'
  else if (/^(herren|knaben|jungen|m)/i.test(c)) gender = 'm'
  return { gender, age: m ? Number(m[2]) : null, index: m?.[3] ? Number(m[3]) : null }
}

// Erwachsenen-Mannschaft („1. Damen“, „Herren 2“)? Nur dort kann man zusätzlich
// zur Hauptmannschaft stehen.
export function isAdultCategory(category: string): boolean {
  return parseCategory(category).age == null && /damen|herren/i.test(category)
}

// Jahrgänge einer Altersklasse in einer Saison: [älterer, jüngerer]
export function birthYearsFor(age: number, startYear: number, offset = 0): [number, number] {
  const older = startYear + 1 - age + offset
  return [older, older + 1]
}

// Altersklasse für einen Jahrgang: 8…18, 99 = aus der Jugend raus
export function ageClassFor(birthYear: number, startYear: number, offset = 0): number {
  for (const a of AGE_CLASSES) {
    const [o, y] = birthYearsFor(a, startYear, offset)
    if (birthYear === o || birthYear === y) return a
  }
  const [oldest] = birthYearsFor(18, startYear, offset)
  return birthYear < oldest ? 99 : 8
}

export function categoryFor(gender: Gender, age: number, index: number | null): string {
  return `${gender}U${age}${index ? `.${index}` : ''}`
}
