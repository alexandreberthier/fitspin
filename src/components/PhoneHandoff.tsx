import { isPrivateNetworkUrl } from '../lib/network'
import { usePhoneUrl, type PhoneUrlState } from '../live/usePhoneUrl'
import { href } from '../router'
import { QrCode } from './QrCode'

/** QR code (or instructions) for a phone in the same Wi-Fi. */
export function PhoneQr({ state, className = 'h-44 w-44' }: { state: PhoneUrlState; className?: string }) {
  if (state.kind === 'ready') return <QrCode text={state.url} className={`mx-auto rounded-2xl sm:mx-0 ${className}`} />
  return (
    <div
      className={`mx-auto flex items-center justify-center rounded-2xl bg-cream p-4 text-center text-sm text-ink-soft sm:mx-0 ${className}`}
    >
      QR-Code erscheint, sobald das Handy die App erreichen kann
    </div>
  )
}

/** Explains how to make the app reachable for the phone, or how to get past the certificate warning. */
export function PhoneQrHelp({ state }: { state: PhoneUrlState }) {
  if (state.kind === 'ready') {
    return (
      <>
        <p className="mt-3 text-sm text-ink-soft">
          Beim ersten Öffnen warnt das Handy vor dem Test-Zertifikat. Android: „Erweitert“ → „Weiter zu …“. iPhone:
          „Details einblenden“ → „Diese Website besuchen“.
        </p>
        <p className="mt-3 font-mono text-xs break-all text-ink-soft select-all">{state.url}</p>
      </>
    )
  }
  if (state.kind === 'needs-lan') {
    return (
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-ink-soft">
        <li>
          Starte die App im Terminal mit{' '}
          <code className="rounded bg-cream px-1.5 py-0.5 text-ink">npm.cmd run dev:handy</code>.
        </li>
        <li>Öffne am PC die angezeigte Adresse, die mit https beginnt.</li>
        <li>Dann erscheint hier ein QR-Code für dein Handy.</li>
      </ol>
    )
  }
  if (state.kind === 'insecure') {
    return (
      <p className="mt-2 text-ink-soft">
        Die App ist im Netzwerk erreichbar, aber ohne HTTPS. Am Handy funktioniert die Kamera nur über HTTPS –
        starte sie deshalb mit <code className="rounded bg-cream px-1.5 py-0.5 text-ink">npm.cmd run dev:handy</code>.
      </p>
    )
  }
  return null
}

/** Start page, desktop only: do everything on the phone (recording and analysis). */
export function PhoneHandoff() {
  const state = usePhoneUrl(href('live'))
  if (state.kind === 'loading') return null
  return (
    <section className="grid gap-6 rounded-[2rem] bg-white/70 p-6 sm:grid-cols-[auto_1fr] sm:items-center sm:p-8">
      <PhoneQr state={state} />
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight">Lieber alles am Handy?</h2>
        {state.kind === 'ready' && (
          <p className="mt-2 text-ink-soft">
            Scanne den Code mit der Handy-Kamera – Aufnahme und Auswertung laufen dann komplett am Handy.
            {isPrivateNetworkUrl(state.url) && ' Handy und PC müssen dafür im selben WLAN sein.'}
          </p>
        )}
        <PhoneQrHelp state={state} />
      </div>
    </section>
  )
}
