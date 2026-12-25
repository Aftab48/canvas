import type { Metadata } from 'next'
import { builtEssays, findEssay } from '@/content'
import { site } from '@/strings/en'
import '@/styles/share.css'

export const metadata: Metadata = { title: 'Share image', robots: { index: false } }

export const dynamicParams = false

export const generateStaticParams = () => [{ slug: 'site' }, ...builtEssays().map(({ slug }) => ({ slug }))]

/** One card, at the top left of the window. The site's own has the drawing that the contents page opens with. */
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const essay = findEssay(slug)
  const { default: Card } = await import(`@/content/${essay ? slug : 'qr-code'}/share`)
  return essay ? <Card title={essay.title} foot={site.name} /> : <Card title={site.name} foot={site.subject} />
}
