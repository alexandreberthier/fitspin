// Entry for scripts/prerender.mjs (build step, runs in Node – not part of the app bundle).
import { renderToString } from 'react-dom/server'
import { LandingPage } from './pages/LandingPage'
import { FAQ } from './pages/landingFaq'
import { structuredData } from './lib/seo'

export { jsonLdScript, originHeadTags, robotsTxt, sitemapXml } from './lib/seo'

/** The landing page as static HTML, for search engines and a fast first paint. */
export function renderLanding(): string {
  return renderToString(<LandingPage />)
}

export function landingStructuredData(origin: string | null): object[] {
  return structuredData(origin, FAQ)
}
