'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export function AccountForm({ email }: { email: string }) {
  const router = useRouter()
  const [newEmail, setNewEmail] = useState(email)
  const [newPassword, setNewPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null); setMsg(null)
    if (newPassword && newPassword !== confirm) {
      setErr('Die neuen Passwörter stimmen nicht überein.')
      return
    }
    const body: Record<string, string> = { currentPassword }
    if (newEmail && newEmail.trim().toLowerCase() !== email) body.email = newEmail
    if (newPassword) body.newPassword = newPassword
    if (!body.email && !body.newPassword) {
      setErr('Bitte E-Mail oder Passwort ändern.')
      return
    }
    setBusy(true)
    const r = await fetch('/api/account', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    setBusy(false)
    if (r.ok) {
      setMsg('Gespeichert.')
      setNewPassword(''); setConfirm(''); setCurrentPassword('')
      router.refresh()
    } else {
      setErr((await r.json().catch(() => ({}))).error ?? 'Fehler')
    }
  }

  return (
    <form onSubmit={submit} className="card space-y-3 max-w-md">
      {err && <p className="text-sm text-danger-text">{err}</p>}
      {msg && <p className="text-sm text-success-text">{msg}</p>}

      <div>
        <label className="label">E-Mail</label>
        <input type="email" className="input" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} autoComplete="username" />
      </div>

      <div className="border-t border-border-tertiary pt-3">
        <div className="text-xs font-medium mb-2">Passwort ändern (optional)</div>
        <div className="space-y-2">
          <div>
            <label className="label">Neues Passwort</label>
            <input type="password" className="input" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="min. 6 Zeichen" autoComplete="new-password" />
          </div>
          <div>
            <label className="label">Neues Passwort bestätigen</label>
            <input type="password" className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
          </div>
        </div>
      </div>

      <div className="border-t border-border-tertiary pt-3">
        <label className="label">Aktuelles Passwort *</label>
        <input type="password" className="input" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" />
        <p className="text-[11px] text-ink-tertiary mt-1">Zur Bestätigung deiner Änderung nötig.</p>
      </div>

      <div className="flex justify-end">
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? '…' : 'Speichern'}</button>
      </div>
    </form>
  )
}
