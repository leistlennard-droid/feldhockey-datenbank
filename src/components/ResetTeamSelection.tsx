'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

// Gewählte Mannschaft gibt es nicht mehr (archiviert, z. B. nach dem Saisonwechsel,
// oder kein Zugriff): Auswahl auf „Alle“ zurücksetzen, sonst wären alle Seiten leer.
export function ResetTeamSelection() {
  const router = useRouter()
  useEffect(() => {
    document.cookie = 'selectedTeamId=ALL; path=/; max-age=31536000; samesite=lax'
    router.refresh()
  }, [router])
  return null
}
