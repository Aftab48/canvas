'use client'

import { ShareCard, type CardWords } from '@/app/_shell/ShareCard'
import { qrCodeFigure1 } from '@/strings/en'
import { codeAt, examine } from './figures/address'
import { Coin, ScratchedSticker } from './figures/scratch'
import { START } from './figures/scratch-state'

const PLATE = { x: 299, y: 14, side: 287 }
const findings = examine(codeAt(START.level), START.hit)

/** Figure 1 at rest: the sticker, the scratches and the coin. The card of the site shows the same. */
export default function Share(words: CardWords) {
  return (
    <ShareCard
      {...words}
      art={() => <ScratchedSticker plate={PLATE} state={START} findings={findings} />}
      marks={(layout) => <Coin layout={layout} plate={PLATE} state={START} dispatch={() => {}} words={qrCodeFigure1.coin} />}
    />
  )
}
