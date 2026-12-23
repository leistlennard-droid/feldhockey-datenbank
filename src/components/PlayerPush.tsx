'use client'

import { useEffect, useState } from 'react'
import { urlBase64ToUint8Array, VAPID_PUBLIC } from '@/lib/vapidKey'

type State = 'loading' | 'unsupported' | 'install' | 'denied' | 'ask' | 'busy' | 'on'

// Erinnerung aufs Handy für den persönlichen Link. Auf dem iPhone geht Push erst,
// wenn die Seite auf dem Home-Bildschirm liegt und von dort geöffnet wird.
export function PlayerPush({ send }: { send: (body: Record<string, unknown>) => Promise<string | null> }) {
  const [state, setState] = useState<State>('loading')
  const [error, setError] = useState<string | null>(null)

  async function link(sub: PushSubscription) {
    const j = sub.toJSON()
    return send({ action: 'push', endpoint: j.endpoint, p256dh: j.keys?.p256dh, auth: j.keys?.auth })
  }

  useEffect(() => {
    if (!VAPID_PUBLIC) return setState('unsupported')
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent)
    const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true
    if (ios && !standalone) return setState('install')
    if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) return setState('unsupported')
    if (Notification.permission === 'denied') return setState('denied')
    navigator.serviceWorker
      .register('/sw.js')
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => reg.pushManager.getSubscription())
      .then(async (sub) => {
        if (!sub) return setState('ask')
        // Abo gehört nach erneuertem Link oder Widerruf evtl. nicht mehr zum Spieler → neu verknüpfen
        setState((await link(sub)) ? 'ask' : 'on')
      })
      .catch(() => setState('ask'))
    // nur beim ersten Öffnen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function enable() {
    setState('busy')
    setError(null)
    try {
      if ((await Notification.requestPermission()) !== 'granted') return setState('denied')
      const reg = await navigator.serviceWorker.ready
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC) as BufferSource }))
      const e = await link(sub)
      if (e) throw new Error(e)
      setState('on')
    } catch (e: any) {
      setState('ask')
      setError(e?.message ?? 'Das hat nicht geklappt.')
    }
  }

  if (state === 'loading' || state === 'unsupported') return null
  if (state === 'on') return <p className="text-xs text-ink-tertiary text-center">Erinnerungen sind auf diesem Gerät an.</p>
  return (
    <div className="card">
      <h2 className="section-title mb-1">Erinnerung aufs Handy</h2>
      {state === 'install' ? (
        <p className="text-sm text-ink-secondary">
          Tippe unten in Safari auf <strong>Teilen</strong> und dann auf <strong>„Zum Home-Bildschirm“</strong>. Öffne den
          Fragebogen danach von dort, dann kannst du hier Erinnerungen einschalten.
        </p>
      ) : state === 'denied' ? (
        <p className="text-sm text-ink-secondary">Benachrichtigungen sind für diese Seite blockiert. Du kannst sie in den Einstellungen deines Geräts erlauben.</p>
      ) : (
        <>
          <p className="text-sm text-ink-secondary mb-3">Morgens um 8:00 Uhr und nach Training oder Spiel um 22:15 Uhr, nur wenn noch etwas offen ist.</p>
          {error && <p role="alert" className="text-sm text-danger-text mb-2">{error}</p>}
          <button type="button" className="btn btn-primary" disabled={state === 'busy'} onClick={enable}>Erinnerungen einschalten</button>
        </>
      )}
    </div>
  )
}
