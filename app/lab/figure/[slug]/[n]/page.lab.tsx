import { readdirSync } from 'node:fs'
import type { Metadata } from 'next'
import { EssayFigure } from '@/content/loaders'
import { LabFigure } from '@/app/lab/loaders'

export const metadata: Metadata = { title: 'One figure', robots: { index: false } }

export const dynamicParams = false

/** Every figure file under content/, plus the two placeholders, which also keep this list from being empty. */
export function generateStaticParams() {
  const real = readdirSync('content', { encoding: 'utf8', recursive: true })
    .map((path) => /^([^\\/]+)[\\/]figures[\\/](\d+)-[^\\/]+\.tsx$/.exec(path))
    .filter((match) => match !== null)
    .map((match) => ({ slug: match[1]!, n: match[2]! }))
  return [...real, { slug: 'placeholder', n: '1' }, { slug: 'placeholder', n: '2' }]
}

// Next's PageProps helper only knows this route in a lab build, so its type is written out.
export default async function Page({ params }: { params: Promise<{ slug: string; n: string }> }) {
  const { slug, n } = await params
  const Figure = slug === 'placeholder' ? LabFigure : EssayFigure
  return (
    <main className="lab-figure">
      <Figure id={`${slug}/${n}`} />
    </main>
  )
}
