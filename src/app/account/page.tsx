import { prisma } from '@/lib/prisma'
import { getSession } from '@/lib/session'
import { AccountForm } from '@/components/AccountForm'

export const dynamic = 'force-dynamic'

const roleLabel: Record<string, string> = {
  ADMIN: 'Admin',
  COACH: 'Trainer',
  PHYSIO: 'Physio',
  VIEWER: 'Nur-Lesen',
}

export default async function AccountPage() {
  const s = getSession()
  if (!s) {
    return (
      <div className="card">
        <h1 className="page-title">Nicht angemeldet</h1>
      </div>
    )
  }

  if (s.uid === 'bootstrap' || s.uid === 'dev') {
    return (
      <div>
        <h1 className="page-title mb-1">Mein Konto</h1>
        <div className="card">
          <p className="text-sm text-ink-secondary">
            Du bist als <strong>Notfall-Admin</strong> (Team-Passwort) angemeldet — hier gibt es
            keine gespeicherten Zugangsdaten. Lege unter <strong>Verwaltung → Benutzer</strong>
            {' '}einen persönlichen Zugang an und melde dich damit an, um E-Mail und Passwort selbst
            zu verwalten.
          </p>
        </div>
      </div>
    )
  }

  const user = await prisma.user.findUnique({
    where: { id: s.uid },
    select: { email: true, name: true, role: true },
  })
  if (!user) {
    return (
      <div className="card">
        <h1 className="page-title">Benutzer nicht gefunden</h1>
      </div>
    )
  }

  return (
    <div>
      <h1 className="page-title mb-1">Mein Konto</h1>
      <p className="text-sm text-ink-secondary mb-4">
        {user.name} · {roleLabel[user.role] ?? user.role}
      </p>
      <AccountForm email={user.email} />
    </div>
  )
}
