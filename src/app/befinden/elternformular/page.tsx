import { notFound } from 'next/navigation'
import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { getTeams } from '@/lib/team'
import { teamLabel } from '@/lib/labels'
import { getPerms } from '@/lib/permissions'
import { consentPoints } from '@/lib/consent'
import { questionsToAgree } from '@/lib/surveyQuestions'
import { NoAccess } from '@/components/NoAccess'
import { PrintButton } from '@/components/PrintButton'

export const dynamic = 'force-dynamic'

export default async function GuardianForm({ searchParams }: { searchParams: { team?: string } }) {
  if (!(await getPerms()).FRAGEBOGEN.edit) return <NoAccess area="Befinden & Belastung" />
  const team = (await getTeams()).find((t) => t.id === searchParams.team && t.kind === 'PLAYERS')
  if (!team) notFound()
  const { surveyQuestions } = await prisma.team.findUniqueOrThrow({ where: { id: team.id }, select: { surveyQuestions: true } })
  const line = 'border-b border-ink-secondary h-9'
  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-4 print:hidden">
        <Link href={`/befinden?team=${team.id}&tab=spieler`} className="text-xs text-ink-secondary hover:underline">← zurück</Link>
        <PrintButton />
      </div>
      <div className="card space-y-4 text-sm">
        <div>
          <h1 className="page-title">Einwilligung der Eltern: Fragebögen im Hockey Hub</h1>
          <p className="text-ink-secondary mt-1">{team.name} · {teamLabel(team)}</p>
        </div>
        <p>
          Die Mannschaft nutzt kurze Fragebögen zum Befinden und nach Training und Spiel. Ihr Kind füllt sie über einen
          persönlichen Link am Handy aus. Weil es unter 18 ist, brauchen wir auch Ihre Einwilligung.
        </p>
        <dl className="space-y-2">
          {consentPoints(team.name, questionsToAgree([{ surveyQuestions, archived: false }])).map((x) => (
            <div key={x.title}><dt className="font-medium">{x.title}</dt><dd>{x.text}</dd></div>
          ))}
        </dl>
        <p className="font-medium">
          Ich bin damit einverstanden, dass mein Kind an den Fragebögen teilnimmt und die Antworten, auch die
          Gesundheitsdaten, wie beschrieben verarbeitet werden. Ich kann das jederzeit beim Trainerteam widerrufen.
        </p>
        <div className="grid grid-cols-2 gap-x-8 gap-y-4 pt-2" style={{ breakInside: 'avoid' }}>
          {['Name des Kindes', 'Geburtsdatum', 'Name des Elternteils', 'Ort, Datum'].map((l) => (
            <div key={l}><div className={line} /><div className="text-xs mt-1">{l}</div></div>
          ))}
          <div className="col-span-2"><div className={line} /><div className="text-xs mt-1">Unterschrift</div></div>
        </div>
      </div>
    </div>
  )
}
