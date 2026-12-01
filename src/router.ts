// Minimal hash-based navigation ("#/analyse"), so the browser's back button
// works and pages can be linked (e.g. from a QR code) without a server.
import { useEffect, useState } from 'react'

export type Route = 'home' | 'analyse'

function parse(hash: string): Route {
  const path = hash.replace(/^#/, '')
  if (path.startsWith('/analyse')) return 'analyse'
  return 'home'
}

export function href(route: Route): string {
  return route === 'home' ? '#/' : `#/${route}`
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
