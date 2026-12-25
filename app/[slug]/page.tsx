import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { builtEssays, findEssay, nextPublished } from '@/content'
import { figures } from '@/content/loaders'
import { figureSlot } from '@/kit/FigureSlot'
import { EssayPage } from '../_shell/EssayPage'
import { essayMetadata } from '../_shell/metadata'
import NotFound, { metadata as notFoundMetadata } from '../not-found'

export const dynamicParams = false

const EssayFigure = figureSlot(figures)

// A static export refuses a dynamic route that generates no pages. While no essay is built, this one generates
// /404, which is the not-found page anyway, so no new address appears. It has to render that page itself:
// calling notFound() here would replace 404.html with an empty document that needs JavaScript to fill in.
const EMPTY = '404'

export function generateStaticParams() {
  const built = builtEssays()
  return built.length > 0 ? built.map(({ slug }) => ({ slug })) : [{ slug: EMPTY }]
}

function essayFor(slug: string) {
  const meta = findEssay(slug)
  if (!meta || meta.status === 'coming') notFound()
  return meta
}

export async function generateMetadata({ params }: PageProps<'/[slug]'>): Promise<Metadata> {
  const { slug } = await params
  if (slug === EMPTY) return { ...notFoundMetadata, robots: { index: false } }
  return essayMetadata(essayFor(slug))
}

export default async function Page({ params }: PageProps<'/[slug]'>) {
  const { slug } = await params
  if (slug === EMPTY) return <NotFound />
  const meta = essayFor(slug)
  // Optional, because the bundler refuses a pattern that matches nothing and no essay.mdx exists yet.
  // A built essay whose file is missing still fails the build when this line runs.
  const { default: Body } = await import(/* turbopackOptional: true */ `@/content/${meta.slug}/essay.mdx`)
  return <EssayPage meta={meta} Body={Body} Figure={EssayFigure} next={nextPublished(meta.slug)} />
}
