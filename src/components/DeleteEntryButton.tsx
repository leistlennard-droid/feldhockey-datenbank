'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export function DeleteEntryButton({
  url,
  confirmText = 'Diesen Eintrag wirklich löschen?',
  label = 'Löschen',
  redirectTo,
  className = 'btn btn-danger text-xs',
}: {
  url: string
  confirmText?: string
  label?: string
  // nach erfolgreichem Löschen dorthin navigieren (statt nur zu refreshen)
  redirectTo?: string
  className?: string
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  async function del() {
    if (!confirm(confirmText)) return
    setBusy(true)
    const res = await fetch(url, { method: 'DELETE' })
    setBusy(false)
    if (res.ok) {
      if (redirectTo) router.push(redirectTo)
      // Router-Cache invalidieren, damit die Zielseite die gelöschte
      // Spielerin nicht mehr aus dem Cache zeigt.
      router.refresh()
    } else {
      alert((await res.json().catch(() => ({}))).error ?? 'Fehler beim Löschen')
    }
  }

  return (
    <button type="button" className={className} disabled={busy} onClick={del}>
      {busy ? '…' : label}
    </button>
  )
}
