import type { MetadataRoute } from 'next'
import { ORIGIN } from './_shell/metadata'

export const dynamic = 'force-static'

/** Nothing is closed to a robot, not even an unlisted essay: it has to read that page to find the noindex on it. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { allow: '/' }, sitemap: `${ORIGIN}/sitemap.xml` }
}
