// Texts and files for search engines and link previews. index.html repeats the title and the
// descriptions (tests/seo.test.ts keeps both in sync); scripts/prerender.mjs uses the rest at
// build time. Only the landing page can be found: the app pages live behind "#/…", which search
// engines ignore – that is intended (they need a camera or a video anyway).

export const SITE = {
  name: 'FitSpin',
  title: 'Bike-Fitting per Video – Sattelhöhe prüfen | FitSpin',
  description:
    'Kostenloses Bike-Fitting im Browser: Film dich 20 Sekunden seitlich auf der Rolle – FitSpin prüft Sattelhöhe und Sitzposition. Ohne Upload, ohne Anmeldung.',
  /** Shorter, friendlier texts for link previews (messengers, social media). */
  shareTitle: 'FitSpin – Sitzt du richtig auf dem Rad?',
  shareDescription:
    'Film dich 20 Sekunden auf der Rolle – FitSpin prüft Sattelhöhe und Sitzposition. Kostenlos, direkt im Browser, dein Video bleibt auf deinem Gerät.',
  /** Preview image for shared links, 1200 × 630 px, in public/. */
  shareImage: '/og-image.png',
} as const

export interface FaqEntry {
  q: string
  a: string
}

/**
 * Structured data (schema.org, JSON-LD) for the landing page: what the app is and the FAQ.
 * Without a known public address (local build) the absolute URLs are left out.
 */
export function structuredData(origin: string | null, faq: readonly FaqEntry[]): object[] {
  const app = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: SITE.name,
    alternateName: 'FitSpin – Bike-Fitting per Video',
    description: SITE.description,
    ...(origin ? { url: `${origin}/`, image: `${origin}${SITE.shareImage}` } : {}),
    applicationCategory: 'SportsApplication',
    operatingSystem: 'Alle – läuft im Browser',
    browserRequirements: 'Aktueller Browser mit WebGL',
    inLanguage: 'de',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
  }
  const questions = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    inLanguage: 'de',
    mainEntity: faq.map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  }
  return [app, questions]
}

/** JSON for a <script> element: "<" is escaped so the text can never close the element. */
export function jsonLdScript(data: object): string {
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`
}

/** Only the landing page is listed – it is the only page with its own content. */
export function sitemapXml(origin: string, lastModified: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${origin}/</loc>
    <lastmod>${lastModified}</lastmod>
  </url>
</urlset>
`
}

export function robotsTxt(origin: string | null): string {
  return `User-agent: *
Allow: /
${origin ? `\nSitemap: ${origin}/sitemap.xml\n` : ''}`
}

/** Head tags that need the public address (canonical URL, absolute preview image). */
export function originHeadTags(origin: string): string {
  const image = `${origin}${SITE.shareImage}`
  return [
    `<link rel="canonical" href="${origin}/" />`,
    `<meta property="og:url" content="${origin}/" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta name="twitter:image" content="${image}" />`,
  ].join('\n    ')
}
