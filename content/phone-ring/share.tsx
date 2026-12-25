'use client'

import { ShareCard, type CardWords } from '@/app/_shell/ShareCard'
import { Label } from '@/kit/Label'
import { Route } from '@/kit/Route'
import { LANDINGS } from '@/lib/ring'
import { phoneRingFigure1 as words } from '@/strings/en'
import { BEHIND, CallAtRest, CallPhone, ScreenState } from './figures/call'

/** The wide drawing of figure 1, placed again under a title of one line. Phones are placed by their middles. */
const PHONE = { x: 240, y: 199, width: 102 }
const SMALL = { width: 50, y: 203, at: [375, 461, 547] }
/** Higher up the phone than in the figure: the small "Canvas" at the bottom left would pass for its name. */
const CALL = { x: 40, y: 140 }

/** Figure 1 at rest: the call on its way in, the locked phone it rings, and the three ways it can land. */
export default function Share(card: CardWords) {
  return (
    <ShareCard
      {...card}
      titleWidth={544}
      art={() => (
        <>
          <CallPhone {...PHONE} landing="full-screen" rings>
            <ScreenState state="locked" width={PHONE.width} />
          </CallPhone>
          {LANDINGS.map((landing, i) => (
            <CallPhone
              key={landing}
              x={SMALL.at[i]}
              y={SMALL.y}
              width={SMALL.width}
              landing={landing}
              rings={landing !== 'silent'}
              behind={BEHIND[landing]}
              way={i ? 'context' : 'subject'}
            />
          ))}
        </>
      )}
      marks={() => (
        <>
          <Route points={[CALL, { x: PHONE.x - PHONE.width / 2 - 3, y: CALL.y }]} />
          <CallAtRest at={CALL} />
          <Route
            line="object"
            points={[
              { x: SMALL.at[0]!, y: SMALL.y - 78 },
              { x: SMALL.at[0]!, y: SMALL.y - 57 },
            ]}
          />
          {LANDINGS.map((landing, i) => (
            <Label key={landing} at={{ x: SMALL.at[i]!, y: SMALL.y + 67 }} soft={i > 0}>
              {words.landings[landing]}
            </Label>
          ))}
        </>
      )}
    />
  )
}
