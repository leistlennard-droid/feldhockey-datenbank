import { findByToken } from '@/lib/surveyData'

// Eigenes Manifest je Link: „Zum Home-Bildschirm“ öffnet dann direkt den Fragebogen.
export async function GET(_: Request, { params }: { params: { token: string } }) {
  if (!(await findByToken(params.token))) return new Response(null, { status: 404 })
  const start = `/f/${params.token}`
  return Response.json(
    {
      id: start, name: 'Hockey Hub Fragebogen', short_name: 'Fragebogen', start_url: start, scope: '/f/',
      display: 'standalone', background_color: '#F5F4F0', theme_color: '#F5F4F0',
      icons: [
        { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      ],
    },
    { headers: { 'Content-Type': 'application/manifest+json', 'Cache-Control': 'private, no-store' } },
  )
}
