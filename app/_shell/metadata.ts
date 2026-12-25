import type { Metadata, MetadataRoute } from 'next'
import { essays, publishedEssays, type BuiltEssay } from '@/content'
import { shareAlt, site } from '@/strings/en'

// What the site says about its pages to search engines, chats and feed readers.

export const ORIGIN = 'https://canvas.aftabalam.tech'

interface PageFacts {
  path: string
  /** What a chat prints under the picture, with the site's name beside it. */
  title: string
  description: string
  /** For the browser's tab, if that is another one. */
  tab?: string
  /** Its picture is public/share/<name>.png, made by `npm run share`, and `shareAlt` says what is on it. */
  picture?: string
  article?: { publishedTime: string; modifiedTime: string }
}

/** Everything a page's `metadata` needs. A chat that reads Twitter's tags gets the same words and picture from Next. */
export const pageMetadata = ({ path, title, description, tab = title, picture = 'site', article }: PageFacts): Metadata => ({
  title: tab,
  description,
  alternates: { canonical: path, types: { 'application/rss+xml': [{ url: '/feed.xml', title: site.name }] } },
  openGraph: {
    ...(article ? { type: 'article', ...article } : { type: 'website' }),
    title,
    description,
    url: path,
    siteName: site.name,
    locale: 'en_GB',
    images: [{ url: `/share/${picture}.png`, width: 1200, height: 630, alt: shareAlt[picture], type: 'image/png' }],
  },
  twitter: { card: 'summary_large_image' },
})

export const essayMetadata = ({ slug, title, promise, status, published, updated }: BuiltEssay): Metadata => ({
  ...pageMetadata({
    path: `/${slug}`,
    title,
    description: site.promise(promise),
    tab: site.pageTitle(title),
    picture: slug,
    article: { publishedTime: published, modifiedTime: updated },
  }),
  ...(status === 'unlisted' && { robots: { index: false } }),
})

/** Every page a reader may find. The about page has no date, because nothing records when its words change. */
export function sitemap(list = essays): MetadataRoute.Sitemap {
  const published = publishedEssays(list)
  return [
    { url: `${ORIGIN}/`, lastModified: published.map(({ updated }) => updated).sort().at(-1) },
    { url: `${ORIGIN}/about` },
    ...published.map(({ slug, updated }) => ({ url: `${ORIGIN}/${slug}`, lastModified: updated })),
  ]
}

const xml = (text: string) => text.replace(/[&<>]/g, (sign) => `&#${sign.charCodeAt(0)};`)

/** The published essays as RSS 2.0, newest first. Of two from one day, the later in build order comes first. */
export function feed(list = essays) {
  const items = publishedEssays(list)
    .reverse()
    .sort((a, b) => b.published.localeCompare(a.published))
    .map(
      ({ slug, title, promise, published }) => `
    <item>
      <title>${xml(title)}</title>
      <link>${ORIGIN}/${slug}</link>
      <guid>${ORIGIN}/${slug}</guid>
      <pubDate>${new Date(published).toUTCString()}</pubDate>
      <description>${xml(site.promise(promise))}</description>
    </item>`,
    )
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${xml(site.name)}</title>
    <link>${ORIGIN}/</link>
    <description>${xml(site.description)}</description>
    <language>en-gb</language>
    <atom:link href="${ORIGIN}/feed.xml" rel="self" type="application/rss+xml"/>${items.join('')}
  </channel>
</rss>
`
}
