import { meta as bloodDonor } from './blood-donor/meta'
import { meta as lift } from './lift/meta'
import { meta as phoneLocation } from './phone-location/meta'
import { meta as phoneRing } from './phone-ring/meta'
import { meta as qrCode } from './qr-code/meta'
import { meta as trainTicket } from './train-ticket/meta'
import type { BuiltEssay, EssayMeta } from './types'
import { meta as upiPayment } from './upi-payment/meta'

export type { BuiltEssay, ComingEssay, EssayMeta, Source } from './types'

/** Every essay, in build order. */
export const essays: readonly EssayMeta[] = [qrCode, upiPayment, phoneLocation, bloodDonor, phoneRing, trainTicket, lift]

const isPublished = (essay: EssayMeta): essay is BuiltEssay => essay.status === 'published'

/** Essays that have a page, listed or not. */
export const builtEssays = (list = essays): BuiltEssay[] =>
  list.filter((essay): essay is BuiltEssay => essay.status !== 'coming')

/** Essays a reader may find: on the contents page, in the feed and in the sitemap. */
export const publishedEssays = (list = essays): BuiltEssay[] => list.filter(isPublished)

/** One row per essay for the contents page. An unlisted essay looks the same as one still to come. */
export type ContentsRow =
  | { slug: string; title: string; coming: true }
  | { slug: string; title: string; coming: false; promise: string; readingMinutes: number }

export const contentsRows = (list = essays): ContentsRow[] =>
  list.map((essay) => {
    const { slug, title } = essay
    return isPublished(essay)
      ? { slug, title, coming: false, promise: essay.promise, readingMinutes: essay.readingMinutes }
      : { slug, title, coming: true }
  })

export const findEssay = (slug: string, list = essays): EssayMeta | undefined =>
  list.find((essay) => essay.slug === slug)

/** The next essay in build order that a reader can open, or null at the end. */
export const nextPublished = (slug: string, list = essays): BuiltEssay | null => {
  const index = list.findIndex((essay) => essay.slug === slug)
  return index < 0 ? null : (list.slice(index + 1).find(isPublished) ?? null)
}
