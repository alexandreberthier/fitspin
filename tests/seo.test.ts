import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { jsonLdScript, originHeadTags, robotsTxt, SITE, sitemapXml, structuredData } from '../src/lib/seo'

const faq = [{ q: 'Wie finde ich die richtige Sattelhöhe?', a: 'Über den Kniewinkel unten im Pedaltritt.' }]

describe('index.html', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')

  it('uses the same title and descriptions as src/lib/seo.ts', () => {
    expect(html).toContain(`<title>${SITE.title}</title>`)
    expect(html).toContain(`<meta name="description" content="${SITE.description}" />`)
    expect(html).toContain(`<meta property="og:title" content="${SITE.shareTitle}" />`)
    expect(html).toContain(`<meta property="og:description" content="${SITE.shareDescription}" />`)
    expect(html).toContain(`content="${SITE.shareImage}"`)
  })

  it('may be indexed by search engines', () => {
    expect(html).not.toMatch(/noindex/)
    expect(readFileSync(new URL('../public/robots.txt', import.meta.url), 'utf8')).not.toMatch(/Disallow:\s*\//)
  })

  it('keeps title and description at a length search engines show in full', () => {
    expect(SITE.title.length).toBeLessThanOrEqual(60)
    expect(SITE.description.length).toBeGreaterThanOrEqual(120)
    expect(SITE.description.length).toBeLessThanOrEqual(160)
  })
})

describe('structured data', () => {
  it('describes a free web app and the FAQ', () => {
    const [app, questions] = structuredData('https://example.org', faq) as Record<string, unknown>[]
    expect(app).toMatchObject({ '@type': 'WebApplication', url: 'https://example.org/', offers: { price: '0' } })
    expect(questions).toMatchObject({
      '@type': 'FAQPage',
      mainEntity: [{ '@type': 'Question', name: faq[0].q, acceptedAnswer: { text: faq[0].a } }],
    })
  })

  it('leaves out absolute URLs when the public address is unknown', () => {
    const [app] = structuredData(null, faq) as Record<string, unknown>[]
    expect(app.url).toBeUndefined()
    expect(app.image).toBeUndefined()
  })

  it('can never close its script element early', () => {
    const script = jsonLdScript({ text: '</script><script>alert(1)</script>' })
    expect(script.match(/<\/script>/g)).toHaveLength(1)
    expect(JSON.parse(script.replace(/^<script[^>]*>|<\/script>$/g, ''))).toEqual({
      text: '</script><script>alert(1)</script>',
    })
  })
})

describe('robots.txt, sitemap and canonical URL', () => {
  it('allows everything and points to the sitemap when the address is known', () => {
    expect(robotsTxt(null)).toBe('User-agent: *\nAllow: /\n')
    expect(robotsTxt('https://example.org')).toContain('Sitemap: https://example.org/sitemap.xml')
  })

  it('lists the landing page in the sitemap', () => {
    const xml = sitemapXml('https://example.org', '2026-12-08')
    expect(xml).toContain('<loc>https://example.org/</loc>')
    expect(xml).toContain('<lastmod>2026-12-08</lastmod>')
  })

  it('sets canonical URL and absolute preview images', () => {
    const tags = originHeadTags('https://example.org')
    expect(tags).toContain('<link rel="canonical" href="https://example.org/" />')
    expect(tags).toContain('content="https://example.org/og-image.png"')
  })
})
