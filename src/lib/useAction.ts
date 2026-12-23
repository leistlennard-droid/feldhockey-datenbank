'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

// API-Aufruf aus einem Bedienelement: sperrt währenddessen, zeigt Fehler, lädt danach neu.
export function useAction() {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function run(url: string, method: 'POST' | 'PATCH' | 'DELETE', body?: unknown): Promise<boolean> {
    setBusy(true)
    setError(null)
    try {
      const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
      if (!r.ok) {
        setError((await r.json().catch(() => ({}))).error ?? 'Speichern fehlgeschlagen.')
        return false
      }
      router.refresh()
      return true
    } catch {
      setError('Keine Verbindung.')
      return false
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, setError, run }
}
