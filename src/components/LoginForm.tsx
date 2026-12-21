'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export function LoginForm({ next }: { next: string }) {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email || undefined, password }),
    })
    setBusy(false)
    if (res.ok) {
      // gewünschte Zielseite honorieren, sonst direkt ins Dashboard
      const target =
        next && next.startsWith('/') && next !== '/' && next !== '/login'
          ? next
          : '/dashboard'
      router.replace(target)
      router.refresh()
    } else {
      setError((await res.json()).error ?? 'Anmeldung fehlgeschlagen')
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      {error && <p className="text-sm text-danger-text">{error}</p>}
      <div>
        <label className="label">E-Mail</label>
        <input
          type="email"
          className="input"
          autoFocus
          autoComplete="username"
          placeholder="name@verein.de"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <div>
        <label className="label">Passwort</label>
        <input
          type="password"
          className="input"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      <button type="submit" className="btn btn-primary w-full" disabled={busy}>
        {busy ? '…' : 'Anmelden'}
      </button>
      <p className="text-[11px] text-ink-tertiary">
        Persönlicher Zugang: E-Mail + Passwort. (Notfall-Admin: E-Mail leer lassen und das
        Team-Passwort verwenden.)
      </p>
    </form>
  )
}
