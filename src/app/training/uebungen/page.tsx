import Link from 'next/link'
import { ExerciseLibrary } from '@/components/ExerciseLibrary'

export const dynamic = 'force-dynamic'

export default function ExercisesPage() {
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <h1 className="page-title">Übungs-Bibliothek</h1>
        <Link href="/training" className="text-xs text-ink-secondary hover:underline">
          ← zurück zu Training
        </Link>
      </div>
      <p className="text-sm text-ink-secondary mb-4">
        Wiederverwendbare Übungen/Drills. In einer Trainingseinheit kannst du Übungen
        von hier übernehmen oder einen Block als Übung speichern.
      </p>
      <ExerciseLibrary />
    </div>
  )
}
