export interface Source {
  title: string
  publisher: string
  url: string
}

interface EssayBase {
  slug: string
  title: string
  /** One short phrase for the contents page and the page description, without a full stop. */
  promise: string
}

/** An essay that is not built yet. It has no page, so it has no dates or sources either. */
export interface ComingEssay extends EssayBase {
  status: 'coming'
}

/** `unlisted` has a page at its address, but nothing links to it and search engines skip it. */
export interface BuiltEssay extends EssayBase {
  status: 'published' | 'unlisted'
  /** ISO dates, such as 2026-12-25. */
  published: string
  updated: string
  factsChecked: string
  readingMinutes: number
  /** The number of the figure used as the essay's still and share image. */
  signatureFigure: number
  /** A plain line or two under the title, for what a reader has to know before the first figure. */
  note?: string
  sources: Source[]
  /** One plain line under the source list, such as a trademark notice. */
  sourcesNote?: string
}

export type EssayMeta = ComingEssay | BuiltEssay
