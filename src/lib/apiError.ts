// Übersetzt Prisma-/Zod-Fehler in verständliche deutsche Meldungen.
export function apiErrorMessage(e: any): string {
  // Zod: statt des rohen JSON-Fehlers die erste Meldung lesbar zurückgeben
  if (e?.name === 'ZodError' && Array.isArray(e?.issues) && e.issues.length > 0) {
    const issue = e.issues[0]
    const field = Array.isArray(issue.path) && issue.path.length ? String(issue.path.join('.')) : ''
    // Zod-Standardtexte sind englisch → durch deutschen Hinweis ersetzen
    const generic = issue.message === 'Required' || /^(Expected|Invalid|String must|Number must)/.test(issue.message)
    if (generic && field) return `Bitte „${field}“ ausfüllen bzw. prüfen.`
    return issue.message
  }
  const code = e?.code
  if (code === 'P2002') {
    const target = Array.isArray(e?.meta?.target) ? e.meta.target.join(',') : String(e?.meta?.target ?? '')
    if (target.includes('jerseyNumber'))
      return 'Diese Rückennummer ist in diesem Team bereits vergeben.'
    if (target.includes('category') || target.includes('season'))
      return 'Ein Team mit dieser Kategorie, diesem Namen und dieser Saison existiert bereits.'
    return 'Dieser Eintrag existiert bereits (eindeutiger Wert doppelt).'
  }
  if (code === 'P2025') return 'Eintrag nicht gefunden.'
  if (code === 'P2003') return 'Verknüpfter Datensatz fehlt oder ist noch in Benutzung.'
  return e?.message ?? 'Unbekannter Fehler.'
}
