// Address under which a phone in the same Wi-Fi can open a page of the app.
import { useEffect, useState } from 'react'
import { isLocalHost, pickLanUrl } from '../lib/network'

export type PhoneUrlState =
  | { kind: 'loading' }
  | { kind: 'ready'; url: string }
  /** Page runs only on this computer – start "npm run dev:handy". */
  | { kind: 'needs-lan' }
  /** Reachable in the network, but without HTTPS the phone camera is blocked. */
  | { kind: 'insecure'; url: string }

function initialState(hashPath: string): PhoneUrlState {
  const { hostname, protocol, origin, pathname } = window.location
  // Opened via localhost: ask the dev server for its network address (see effect).
  if (isLocalHost(hostname)) return { kind: 'loading' }
  // Already opened via a network address or online: just reuse it.
  const url = `${origin}${pathname}${hashPath}`
  return protocol === 'https:' ? { kind: 'ready', url } : { kind: 'insecure', url }
}

/** `hashPath` e.g. "#/analyse/live" or "#/kamera?raum=abc". */
export function usePhoneUrl(hashPath: string): PhoneUrlState {
  const [state, setState] = useState<PhoneUrlState>(() => initialState(hashPath))

  useEffect(() => {
    const { hostname, pathname } = window.location
    if (!isLocalHost(hostname)) return
    let cancelled = false
    fetch('/__network-urls')
      .then((response) => (response.ok ? response.json() : []))
      .then((urls: unknown) => {
        if (cancelled) return
        const lan = Array.isArray(urls) ? pickLanUrl(urls.filter((u): u is string => typeof u === 'string')) : null
        setState(lan ? { kind: 'ready', url: `${lan}${pathname}${hashPath}` } : { kind: 'needs-lan' })
      })
      .catch(() => !cancelled && setState({ kind: 'needs-lan' }))
    return () => {
      cancelled = true
    }
  }, [hashPath])

  return state
}
