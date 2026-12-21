import { NextResponse } from 'next/server'
import { apiErrorMessage } from '@/lib/apiError'

export const runtime = 'nodejs'

const BUCKET = 'exercise-images'

// Lädt eine (bereits client-seitig verkleinerte) Bilddatei in den
// öffentlichen Supabase-Storage-Bucket und liefert die öffentliche URL.
export async function POST(req: Request) {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) {
    return NextResponse.json(
      { error: 'Bild-Upload nicht konfiguriert (SUPABASE_URL/SERVICE_ROLE_KEY fehlen).' },
      { status: 400 },
    )
  }
  try {
    const form = await req.formData()
    const file = form.get('file')
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Keine Datei.' }, { status: 400 })
    }
    if (file.size > 4_000_000) {
      return NextResponse.json({ error: 'Bild zu groß (max. 4 MB).' }, { status: 400 })
    }
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')
    const path = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}.${ext || 'jpg'}`
    const buf = Buffer.from(await file.arrayBuffer())

    const up = await fetch(`${url}/storage/v1/object/${BUCKET}/${path}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        apikey: key,
        'Content-Type': file.type || 'image/jpeg',
        'x-upsert': 'true',
      },
      body: buf,
    })
    if (!up.ok) {
      const detail = (await up.text()).slice(0, 300)
      return NextResponse.json(
        {
          error: `Upload abgelehnt (HTTP ${up.status}): ${detail || 'keine Details'} — Bucket „${BUCKET}" prüfen (Name exakt + Public) bzw. SUPABASE_SERVICE_ROLE_KEY.`,
          detail,
          status: up.status,
        },
        { status: 400 },
      )
    }
    const publicUrl = `${url}/storage/v1/object/public/${BUCKET}/${path}`
    return NextResponse.json({ url: publicUrl }, { status: 201 })
  } catch (e: any) {
    return NextResponse.json({ error: apiErrorMessage(e) }, { status: 400 })
  }
}
