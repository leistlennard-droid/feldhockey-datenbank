import Link from 'next/link'

// Leerer Zustand mit Nutzen-Satz und klarem ersten Schritt statt „Noch keine …“
export function EmptyState({
  title,
  text,
  action,
  secondary,
}: {
  title: string
  text: string
  action?: { label: string; href: string }
  secondary?: { label: string; href: string }
}) {
  return (
    <div className="rounded-xl border border-dashed border-border-strong bg-bg-base/60 px-5 py-8 text-center">
      <div className="text-[15px] font-semibold text-ink-primary">{title}</div>
      <p className="text-sm text-ink-secondary mt-1 max-w-md mx-auto">{text}</p>
      {(action || secondary) && (
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {action && <Link href={action.href} className="btn btn-primary">{action.label}</Link>}
          {secondary && <Link href={secondary.href} className="btn">{secondary.label}</Link>}
        </div>
      )}
    </div>
  )
}
