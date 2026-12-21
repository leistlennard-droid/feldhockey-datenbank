'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export function RestoreButton({
  url,
  label = 'Wiederherstellen',
}: {
  url: string
  label?: string
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  async function restore() {
    setBusy(true)
    const res = await fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ restore: true }),
    })
    setBusy(false)
    if (res.ok) router.refresh()
    else alert((await res.json().catch(() => ({}))).error ?? 'Fehler beim Wiederherstellen')
  }

  return (
    <button type="button" className="btn btn-primary text-xs" disabled={busy} onClick={restore}>
      {busy ? '…' : label}
    </button>
  )
}
