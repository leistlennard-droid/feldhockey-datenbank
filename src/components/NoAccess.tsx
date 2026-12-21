import Link from 'next/link'

export function NoAccess({ area }: { area?: string }) {
  return (
    <div className="card">
      <h1 className="page-title mb-1">Kein Zugriff</h1>
      <p className="text-sm text-ink-secondary">
        Für diesen Bereich{area ? ` (${area})` : ''} hat deine Rolle keine Sicht-Berechtigung.
        Wende dich an einen Admin, wenn du Zugriff brauchst.
      </p>
      <Link href="/dashboard" className="btn mt-3 inline-block">Zum Dashboard</Link>
    </div>
  )
}
