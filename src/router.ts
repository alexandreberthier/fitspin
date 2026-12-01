// Minimal hash-based navigation ("#/analyse/live"), so the browser's back
// button works and pages can be linked (e.g. from a QR code) without a server.
import { useEffect, useState } from 'react'

export type Route = 'home' | 'start' | 'live' | 'video' | 'result'

const PATHS: Record<Route, string> = {
  home: '/',
  start: '/analyse',
  live: '/analyse/live',
  video: '/analyse/video',
  result: '/analyse/ergebnis',
}

function parse(hash: string): Route {
  const path = hash.replace(/^#/, '').replace(/\/+$/, '') || '/'
  const match = (Object.keys(PATHS) as Route[]).find((route) => PATHS[route] === path)
  return match ?? 'home'
}

export function href(route: Route): string {
  return `#${PATHS[route]}`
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
