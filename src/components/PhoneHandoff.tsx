import { useEffect, useState } from 'react'
import { isLocalHost, pickLanUrl } from '../lib/network'
import { href } from '../router'
import { QrCode } from './QrCode'

type State =
  | { kind: 'loading' }
  | { kind: 'ready'; url: string }
  /** Page runs only on this computer – start "npm run dev:handy". */
  | { kind: 'needs-lan' }
  /** Reachable in the network, but without HTTPS the phone camera is blocked. */
  | { kind: 'insecure'; url: string }

const LIVE_PATH = href('live')

function initialState(): State {
  const { hostname, protocol, origin, pathname } = window.location
  // Opened via localhost: ask the dev server for its network address (see effect).
  if (isLocalHost(hostname)) return { kind: 'loading' }
  // Already opened via a network address or online: just reuse it.
  const url = `${origin}${pathname}${LIVE_PATH}`
  return protocol === 'https:' ? { kind: 'ready', url } : { kind: 'insecure', url }
}

/** Desktop only: QR code that opens the live mode on the phone (same Wi-Fi). */
export function PhoneHandoff() {
  const [state, setState] = useState<State>(initialState)

  useEffect(() => {
    const { hostname, pathname } = window.location
    if (!isLocalHost(hostname)) return
    let cancelled = false
    fetch('/__network-urls')
      .then((response) => (response.ok ? response.json() : []))
      .then((urls: unknown) => {
        if (cancelled) return
        const lan = Array.isArray(urls) ? pickLanUrl(urls.filter((u): u is string => typeof u === 'string')) : null
        setState(lan ? { kind: 'ready', url: `${lan}${pathname}${LIVE_PATH}` } : { kind: 'needs-lan' })
      })
      .catch(() => !cancelled && setState({ kind: 'needs-lan' }))
    return () => {
      cancelled = true
    }
  }, [])

  if (state.kind === 'loading') return null

  return (
    <section className="grid gap-6 rounded-[2rem] bg-white/70 p-6 sm:grid-cols-[auto_1fr] sm:items-center sm:p-8">
      {state.kind === 'ready' ? (
        <QrCode text={state.url} className="mx-auto h-44 w-44 rounded-2xl sm:mx-0" />
      ) : (
        <div className="mx-auto flex h-44 w-44 items-center justify-center rounded-2xl bg-cream p-4 text-center text-sm text-ink-soft sm:mx-0">
          QR-Code erscheint, sobald das Handy die App erreichen kann
        </div>
      )}
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight">Lieber mit dem Handy filmen?</h2>
        {state.kind === 'ready' && (
          <>
            <p className="mt-2 text-ink-soft">
              Scanne den Code mit der Handy-Kamera – die App öffnet sich direkt im Live-Modus. Handy und PC müssen im
              selben WLAN sein.
            </p>
            <p className="mt-3 text-sm text-ink-soft">
              Beim ersten Öffnen warnt das Handy vor dem Test-Zertifikat. Android: „Erweitert“ → „Weiter zu …“.
              iPhone: „Details einblenden“ → „Diese Website besuchen“.
            </p>
            <p className="mt-3 font-mono text-xs break-all text-ink-soft select-all">{state.url}</p>
          </>
        )}
        {state.kind === 'needs-lan' && (
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-ink-soft">
            <li>
              Starte die App im Terminal mit <code className="rounded bg-cream px-1.5 py-0.5 text-ink">npm.cmd run dev:handy</code>.
            </li>
            <li>Öffne am PC die angezeigte Adresse, die mit https beginnt.</li>
            <li>Dann erscheint hier ein QR-Code für dein Handy.</li>
          </ol>
        )}
        {state.kind === 'insecure' && (
          <p className="mt-2 text-ink-soft">
            Die App ist im Netzwerk erreichbar, aber ohne HTTPS. Am Handy funktioniert die Kamera nur über HTTPS –
            starte sie deshalb mit <code className="rounded bg-cream px-1.5 py-0.5 text-ink">npm.cmd run dev:handy</code>.
          </p>
        )}
      </div>
    </section>
  )
}
