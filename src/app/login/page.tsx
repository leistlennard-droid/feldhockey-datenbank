import { LoginForm } from '@/components/LoginForm'

export const dynamic = 'force-dynamic'

export default function LoginPage({
  searchParams,
}: {
  searchParams: { next?: string }
}) {
  const next = typeof searchParams.next === 'string' ? searchParams.next : '/'
  return (
    <div className="max-w-sm mx-auto mt-16">
      <div className="card">
        <h1 className="page-title mb-1">Anmelden</h1>
        <p className="text-sm text-ink-secondary mb-4">
          Hockey Performance Hub — bitte das Team-Passwort eingeben.
        </p>
        <LoginForm next={next} />
      </div>
    </div>
  )
}
