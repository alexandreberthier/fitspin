// Build step after "vite build" (see package.json "build"):
// - writes the landing page as static HTML into dist/index.html, so search engines and link
//   previews see the content without running JavaScript, and the page appears faster;
// - adds structured data (schema.org) and preloads the two main fonts;
// - on Vercel, where the public address is known, adds the canonical URL, absolute preview
//   image URLs, sitemap.xml and the sitemap line in robots.txt.
// Pages behind "#/…" (e.g. a QR-code link) hide the pre-rendered landing page until the app
// has rendered them, so it never flashes up there.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

// Same drive-letter normalisation as scripts/run.mjs (Windows terminals in VS Code).
const upperDrive = (path) => path.replace(/^[a-z]:/, (drive) => drive.toUpperCase())
const root = upperDrive(fileURLToPath(new URL('..', import.meta.url)))
const dist = `${root}/dist`

// Vercel sets the production domain (without "https://") at build time; locally it is unknown.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL
const origin = host ? `https://${host}` : null

const server = await createServer({
  root,
  logLevel: 'error',
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, ws: false },
})

try {
  const page = await server.ssrLoadModule('/src/prerender.tsx')
  let html = readFileSync(`${dist}/index.html`, 'utf8')

  const replaceOnce = (search, replacement) => {
    if (!html.includes(search)) throw new Error(`prerender: "${search}" not found in dist/index.html`)
    html = html.replace(search, () => replacement)
  }

  // Main fonts of the first screen (headline + text), latin subset only.
  const assets = readdirSync(`${dist}/assets`)
  const fonts = ['bricolage-grotesque-latin-wght-normal', 'figtree-latin-wght-normal'].map((name) => {
    const file = assets.find((f) => f.startsWith(`${name}-`) && f.endsWith('.woff2'))
    if (!file) throw new Error(`prerender: font ${name} not found in dist/assets`)
    return `<link rel="preload" href="/assets/${file}" as="font" type="font/woff2" crossorigin />`
  })

  const head = [
    ...fonts,
    ...(origin ? [page.originHeadTags(origin)] : []),
    '<style>[data-prerender]{display:contents}[data-deep-link] [data-prerender]{display:none}</style>',
    `<script>if(!/^(#\\/?)?$/.test(location.hash))document.documentElement.setAttribute('data-deep-link','')</script>`,
    ...page.landingStructuredData(origin).map((data) => page.jsonLdScript(data)),
  ].join('\n    ')

  // Relative preview image only where the absolute one could not be set.
  if (origin) {
    html = html.replace(/\s*<meta property="og:image" content="\/[^"]*" \/>/, '')
    html = html.replace(/\s*<meta name="twitter:image" content="\/[^"]*" \/>/, '')
  }
  replaceOnce('  </head>', `    ${head}\n  </head>`)
  replaceOnce('<div id="root"></div>', `<div id="root"><div data-prerender>${page.renderLanding()}</div></div>`)
  writeFileSync(`${dist}/index.html`, html)

  writeFileSync(`${dist}/robots.txt`, page.robotsTxt(origin))
  if (origin) writeFileSync(`${dist}/sitemap.xml`, page.sitemapXml(origin, new Date().toISOString().slice(0, 10)))

  console.log(`prerender: landing page written${origin ? `, sitemap for ${origin}` : ' (no public address – local build)'}`)
} finally {
  await server.close()
}
