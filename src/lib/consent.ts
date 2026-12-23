import type { NewQuestion } from '@/lib/surveyQuestions'


// Text der Einwilligung (Link der Spieler und Elternformular zum Ausdrucken).
// Bei inhaltlichen Änderungen CONSENT_VERSION in lib/survey.ts erhöhen, dann wird
// die Einwilligung neu eingeholt.
// Eigene und umformulierte Fragen der Mannschaft stehen in einem eigenen Punkt.
export function consentPoints(club: string, more: NewQuestion[] = []): { title: string; text: string }[] {
  return [
    {
      title: 'Was wird gefragt?',
      text: 'Befinden: Schlaf, Frische, Muskeln, Stress und Stimmung, freiwillig Schlafstunden und Schmerzen. Nach Training und Spiel: Anstrengung, Trainingsqualität, eigene Leistung, Dauer und freiwillig ein Kommentar. Das sind zum Teil Gesundheitsdaten.',
    },
    ...(more.length
      ? [{
          title: 'Weitere Fragen deiner Mannschaft',
          text: more.map((q) => `„${q.text}“${q.medicalOnly ? ' (Antwort sehen nur Physio und Admins)' : ''}`).join(', '),
        }]
      : []),
    { title: 'Wofür?', text: 'Um das Training an die Belastung anzupassen und Überlastung früh zu erkennen.' },
    {
      title: 'Wer liest mit?',
      text: 'Trainerinnen und Trainer der eigenen Mannschaft, die Physio und die Admins des Hubs, jeweils mit Namen. Einzelheiten zu Schmerzen sehen nur Physio und Admins.',
    },
    {
      title: 'Freiwillig',
      text: 'Die Teilnahme ist freiwillig. Wer nicht mitmacht, hat dadurch keine Nachteile, auch nicht bei der Aufstellung. Im Hub steht dann nur „nimmt nicht teil“.',
    },
    {
      title: 'Löschen und Widerruf',
      text: 'Eigene Antworten lassen sich über den persönlichen Link jederzeit ansehen und löschen, die Einwilligung lässt sich dort jederzeit für die Zukunft widerrufen. Dann werden alle Antworten gelöscht. In Sicherungskopien bleiben sie noch etwa 14 Tage.',
    },
    {
      title: 'Wie lange gespeichert?',
      text: 'Höchstens 12 Monate. Nach einem Austritt aus dem Verein 30 Tage.',
    },
    {
      title: 'Wer ist verantwortlich?',
      text: `${club}. Gespeichert wird im Hockey Hub bei den technischen Dienstleistern Vercel und Supabase. Fragen beantwortet das Trainerteam.`,
    },
  ]
}
