import { feed } from '@/app/_shell/metadata'

// A static export writes a route's answer to a file only if it is told that the answer never changes.
export const dynamic = 'force-static'

export const GET = () => new Response(feed(), { headers: { 'content-type': 'application/xml; charset=utf-8' } })
