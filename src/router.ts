// Minimal hash-based navigation ("#/analyse/live"), so the browser's back
// button works and pages can be linked (e.g. from a QR code) without a server.
import { useEffect, useState } from 'react'

export type Route = 'home' | 'start' | 'live' | 'video' | 'result' | 'camera' | 'history' | 'privacy'

const PATHS: Record<Route, string> = {
  home: '/',
  start: '/analyse',
  live: '/analyse/live',
  video: '/analyse/video',
  result: '/analyse/ergebnis',
  /** Phone used as a camera for the desktop: #/kamera?raum=<id> */
  camera: '/kamera',
  history: '/verlauf',
  privacy: '/datenschutz',
}

function parse(hash: string): Route {
  const path = hash.replace(/^#/, '').split('?')[0].replace(/\/+$/, '') || '/'
  const match = (Object.keys(PATHS) as Route[]).find((route) => PATHS[route] === path)
  return match ?? 'home'
}

export function href(route: Route): string {
  return `#${PATHS[route]}`
}

/** Query parameters inside the hash, e.g. "raum" in #/kamera?raum=abc. */
export function hashParam(name: string): string | null {
  const query = window.location.hash.split('?')[1]
  return query ? new URLSearchParams(query).get(name) : null
}

export function navigate(route: Route, options: { replace?: boolean } = {}): void {
  if (options.replace) window.location.replace(href(route))
  else window.location.hash = PATHS[route]
}

/** Current route; scrolls to the top whenever the route changes. */
export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parse(window.location.hash))
  useEffect(() => {
    let current = parse(window.location.hash)
    const onChange = () => {
      const next = parse(window.location.hash)
      if (next === current) return
      current = next
      setRoute(next)
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}
