'use client'

import { useEffect, useState } from 'react'

const VAPID = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ''

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  const arr = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i)
  return arr
}

type State = 'hidden' | 'ios-install' | 'enable' | 'busy' | 'done' | 'error'

export function PushSetup() {
  const [state, setState] = useState<State>('hidden')
  const [msg, setMsg] = useState('')

  useEffect(() => {
    if (typeof window === 'undefined') return
    if (window.location.pathname === '/login') return
    if (!VAPID) return
    if (localStorage.getItem('push-done') === '1') return

    const supported =
      'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent)
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as any).standalone === true

    if (isIOS && !standalone) {
      setState('ios-install')
      return
    }
    if (!supported) return
    if (Notification.permission === 'denied') return

    navigator.serviceWorker.register('/sw.js').catch(() => {})

    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => {
        if (sub) {
          // vorhandenes Abo einmal aktualisieren → verknüpft es mit dem
          // aktuell angemeldeten Nutzer (für team-gefilterte Push).
          const j = sub.toJSON() as any
          if (j.endpoint && localStorage.getItem('push-linked') !== '1') {
            fetch('/api/push/subscribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                endpoint: j.endpoint,
                p256dh: j.keys?.p256dh,
                auth: j.keys?.auth,
              }),
            })
              .then((r) => { if (r.ok) localStorage.setItem('push-linked', '1') })
              .catch(() => {})
          }
          localStorage.setItem('push-done', '1')
          setState('hidden')
        } else {
          setState('enable')
        }
      })
      .catch(() => setState('enable'))
  }, [])

  async function enable() {
    setState('busy')
    try {
      const perm = await Notification.requestPermission()
      if (perm !== 'granted') {
        setState('error')
        setMsg('Benachrichtigungen wurden nicht erlaubt.')
        return
      }
      const reg = await navigator.serviceWorker.ready
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID) as BufferSource,
      })
      const json = sub.toJSON() as any
      const res = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          endpoint: json.endpoint,
          p256dh: json.keys?.p256dh,
          auth: json.keys?.auth,
        }),
      })
      if (!res.ok) throw new Error('Server lehnte das Abo ab.')
      localStorage.setItem('push-done', '1')
      setState('done')
    } catch (e: any) {
      setState('error')
      setMsg(e?.message ?? 'Aktivierung fehlgeschlagen.')
    }
  }

  if (state === 'hidden') return null

  return (
    <div className="mb-4 card flex flex-col sm:flex-row sm:items-center gap-3 text-sm">
      {state === 'ios-install' && (
        <span className="text-ink-secondary">
          🎂 Für Geburtstags-Benachrichtigungen auf dem iPhone: unten <strong>Teilen</strong> →{' '}
          <strong>„Zum Home-Bildschirm"</strong>, dann die App von dort öffnen und hier aktivieren.
        </span>
      )}
      {state === 'enable' && (
        <>
          <span className="flex-1">🎂 Push bei Geburtstagen einer Spielerin erhalten?</span>
          <button className="btn btn-primary" onClick={enable}>
            Benachrichtigungen aktivieren
          </button>
        </>
      )}
      {state === 'busy' && <span className="text-ink-secondary">Aktiviere…</span>}
      {state === 'done' && (
        <span className="text-success-text">
          ✓ Geburtstags-Benachrichtigungen aktiv. (Bei Bedarf Seite neu laden.)
        </span>
      )}
      {state === 'error' && <span className="text-danger-text">Fehler: {msg}</span>}
      {(state === 'enable' || state === 'ios-install' || state === 'error') && (
        <button
          className="btn"
          onClick={() => {
            localStorage.setItem('push-done', '1')
            setState('hidden')
          }}
        >
          Später
        </button>
      )}
    </div>
  )
}
