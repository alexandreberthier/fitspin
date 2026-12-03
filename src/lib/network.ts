// Choosing the address a phone in the same Wi-Fi can use to open the app.

/** Rank of a private IPv4 address: home Wi-Fi first, virtual adapters (WSL, VPN) last. */
function rank(host: string): number {
  if (/^192\.168\./.test(host)) return 0
  if (/^10\./.test(host)) return 1
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return 2 // often Docker/WSL/Hyper-V
  return 3
}

/**
 * Picks the best network URL reported by the dev server (e.g.
 * "https://192.168.1.20:5173/"). Only HTTPS URLs work for the camera on a
 * phone, so HTTP URLs are ignored. Returns null if none is usable.
 */
export function pickLanUrl(urls: string[]): string | null {
  const candidates = urls
    .map((url) => {
      try {
        return new URL(url)
      } catch {
        return null
      }
    })
    .filter((u): u is URL => !!u && u.protocol === 'https:' && /^\d+\.\d+\.\d+\.\d+$/.test(u.hostname))
    .sort((a, b) => rank(a.hostname) - rank(b.hostname))
  return candidates[0]?.origin ?? null
}

/** True if the URL points into the local network (private IPv4 or .local) – a phone must be in the same Wi-Fi. */
export function isPrivateNetworkUrl(url: string): boolean {
  let host: string
  try {
    host = new URL(url).hostname
  } catch {
    return false
  }
  return rank(host) < 3 || host.endsWith('.local')
}

/**
 * Address the phone should open when the app runs online. A known public address wins over the
 * current one: e.g. a Vercel deployment address needs a Vercel login, the production domain doesn't.
 */
export function onlinePhoneUrl(origin: string, pathname: string, hashPath: string, publicOrigin = ''): string {
  return `${publicOrigin.replace(/\/+$/, '') || origin}${pathname}${hashPath}`
}

/** True if the page is opened on this computer only (not reachable by a phone). */
export function isLocalHost(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]' || hostname === '::1'
}
