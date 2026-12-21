import type { MetadataRoute } from 'next'

// Komplett von Suchmaschinen ausschließen (personenbezogene Vereinsdaten).
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', disallow: '/' },
  }
}
