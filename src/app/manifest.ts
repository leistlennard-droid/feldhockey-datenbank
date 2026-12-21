import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Hockey Performance Hub',
    short_name: 'Hockey Hub',
    description: 'Kader-, Athletik- und Aufstellungs-Verwaltung',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#F5F4F0',
    theme_color: '#F5F4F0',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/app-icon.png', sizes: '1024x1024', type: 'image/png' },
    ],
  }
}
