import type { Metadata } from 'next'
import { EssayPage } from '@/app/_shell/EssayPage'
import type { BuiltEssay } from '@/content'
import { figureSlot } from '@/kit/FigureSlot'
import { labFigures } from '../loaders'
import Body from './essay.mdx'

export const metadata: Metadata = { title: 'Placeholder essay', robots: { index: false } }

const meta: BuiltEssay = {
  slug: 'placeholder',
  status: 'unlisted',
  title: 'How a placeholder essay fills a page',
  promise: 'What a page looks like before anyone has written it',
  published: '2026-12-25',
  updated: '2026-12-25',
  factsChecked: '2026-12-25',
  readingMinutes: 3,
  signatureFigure: 1,
  sources: [
    { title: 'Example Domain', publisher: 'IANA', url: 'https://example.com/' },
    { title: 'Reserved Top Level DNS Names', publisher: 'IETF', url: 'https://www.rfc-editor.org/rfc/rfc2606' },
  ],
}

// A stand-in for the next published essay, so that the closing link can be styled.
const next: BuiltEssay = { ...meta, status: 'published', slug: 'lab/placeholder', title: 'The same placeholder again' }

const LabFigure = figureSlot(labFigures)

export default function PlaceholderPage() {
  return <EssayPage meta={meta} Body={Body} Figure={LabFigure} next={next} />
}
