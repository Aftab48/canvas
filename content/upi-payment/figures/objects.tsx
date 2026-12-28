import type { ReactNode } from 'react'
import { fmt } from '@/kit/format'
import { SoundArcs } from '@/kit/objects/SoundArcs'
import { ways, type ObjectProps } from '@/kit/objects/ways'

// The things this essay draws, each a flat front view around 0,0. The phone, the envelope and the padlock are the kit's.
// Nothing here uses a hook, because the still of the contents page is drawn on the server from the same objects.

/** `scale` is 1 on the narrow drawing and 1.6 on the wide one, unless a figure says otherwise. */
export interface PartProps extends ObjectProps {
  scale?: number
}

const stand = ({ x = 0, y = 0, scale = 1 }: PartProps) => `translate(${fmt(x)} ${fmt(y)}) scale(${fmt(scale)})`

/** An object of two paths: the outline, which hides what is behind it, and the lines inside. */
const object = (outline: string, inside: string) =>
  function Part({ way = 'subject', ...place }: PartProps) {
    return (
      <g transform={stand(place)}>
        <path className={ways[way].outline} d={outline} />
        <path className={ways[way].inside} d={inside} />
      </g>
    )
  }

/** You. Its point is the left end, which stands on the edge of the sheet, because the reader's hand is outside it. 36 by 22. */
export const Finger = object('M0 -11H25A11 11 0 0 1 25 11H0', 'M24 -6H29A6 6 0 0 1 29 6H24Q21 0 24 -6M6 -11Q9 -6 6 -2')

/** The wall of a bank, 56 by 48, for hatching the bank that said no. */
export const bankWall = 'M-28 -10L0 -24L28 -10V24H-28Z'
export const Bank = object(`${bankWall}M-28 -10H28M-28 16H28`, 'M-21 -10V16M-15 -10V16M-3 -10V16M3 -10V16M15 -10V16M21 -10V16')

/** What the shop's payment bank has and the others lack. The @ on its cover is a label. 23 by 26. */
export const AddressBook = object('M-10 -13H10V13H-10Z', 'M-6 -13V13M10 -7H13V-2H10M10 1H13V6H10')

/** The bank behind your app, which the phone half hides. All in thin lines. 28 by 24. */
export const SmallBank = (place: PartProps) => (
  <path className="solid line-detail" transform={stand(place)} d="M-14 -5L0 -12L14 -5V12H-14ZM-14 -5H14M-9 -5V8M0 -5V8M9 -5V8M-14 8H14" />
)

/** The shop: the speaker on its counter, 32 by 44. `blank` leaves the grille empty, for a sign that stands there instead. */
export function Speaker({ sounds, blank, way = 'subject', ...place }: PartProps & { sounds?: boolean; blank?: boolean }) {
  const { x = 0, y = 0, scale = 1 } = place
  return (
    <>
      <g transform={stand(place)}>
        <rect className={ways[way].outline} x={-16} y={-22} width={32} height={44} rx={4} />
        <circle className={ways[way].inside} cy={5} r={11} />
        <path className={ways[way].inside} d={`M-10 -15H-2${blank ? '' : 'M-5 1H5M-7 5H7M-5 9H5'}`} />
      </g>
      {sounds && (
        <SoundArcs x={x} y={y - 22 * scale} turn={-90} heights={[10 * scale, 18 * scale]} gaps={[4 * scale, 8 * scale]} />
      )}
    </>
  )
}

/**
 * The switch, 56 across. Eight sides, so that nobody takes it for a handle, which is round. `hand` turns the hand on its
 * dial, in degrees clockwise from the right, and without it there is only a dot. Children take the place of the dial.
 */
export function Switch({ hand = null, children, way = 'subject', ...place }: PartProps & { hand?: number | null; children?: ReactNode }) {
  return (
    <g transform={stand(place)}>
      <path className={ways[way].outline} d="M-11.6 -28H11.6L28 -11.6V11.6L11.6 28H-11.6L-28 11.6V-11.6Z" />
      {children ?? (
        <>
          <circle className={ways[way].inside} r={13} />
          {hand === null ? (
            <circle className={ways[way].inside} r={1.5} />
          ) : (
            <path className={ways[way].inside} d="M0 0H13" transform={`rotate(${fmt(hand)})`} />
          )}
        </>
      )}
    </g>
  )
}
