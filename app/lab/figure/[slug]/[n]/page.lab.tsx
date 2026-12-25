import type { Metadata } from 'next'
import { labFigures } from '@/app/lab/loaders'
import { figures } from '@/content/loaders'
import { figureSlot } from '@/kit/FigureSlot'

export const metadata: Metadata = { title: 'One figure', robots: { index: false } }

export const dynamicParams = false

const all = { ...figures, ...labFigures }
const AnyFigure = figureSlot(all)

export function generateStaticParams() {
  return Object.keys(all).map((id) => {
    const [slug, n] = id.split('/')
    return { slug, n }
  })
}

// Next's PageProps helper only knows this route in a lab build, so its type is written out.
export default async function Page({ params }: { params: Promise<{ slug: string; n: string }> }) {
  const { slug, n } = await params
  return (
    <main className="lab-figure">
      <AnyFigure id={`${slug}/${n}`} />
    </main>
  )
}
