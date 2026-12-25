'use client'

import { ShareCard, type CardWords } from '@/app/_shell/ShareCard'

/** Only the title so far, so that the lab site builds. The drawing of figure 1 comes next. */
export default function Share(words: CardWords) {
  return <ShareCard {...words} art={() => null} />
}
