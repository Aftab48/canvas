import { nearest, type Layout, type Point } from '@/kit/geometry'
import { ACTORS, type Actor } from '@/lib/upi'

/** A line of the map, by its party away from the switch. Yours is the odd one: it runs from your finger to the phone. */
export type Line = Exclude<Actor, 'switch'>

export const LINES: readonly Line[] = ['you', 'app', 'shopApp', 'yourBank', 'theirBank']

/** `dy` is how far down a figure puts the narrow map, to make room for something above it. */
function narrow(dy: number) {
  const at = (x: number, y: number): Point => ({ x, y: y + dy })
  return {
    scale: 1,
    /** The middle of each party, and for your finger its left end. */
    parties: {
      you: at(0, 60),
      app: at(98, 64),
      switch: at(180, 160),
      yourBank: at(98, 268),
      theirBank: at(262, 268),
      shopApp: at(262, 52),
    } satisfies Record<Actor, Point>,
    /** The middle of the words on the phone. */
    screen: at(98, 52),
    smallBank: at(134, 26),
    book: at(287, 66),
    speaker: at(339, 54),
    /** The strips under the two banks that hold an account, as wide as the banks. */
    yourChangePaise: at(98, 307),
    shopChangePaise: at(262, 307),
    /** From each party to the switch, and from your finger to the phone. */
    lines: {
      you: [at(36, 60), at(70, 60)],
      app: [at(126, 92), at(160.2, 140.2)],
      shopApp: [at(234, 76), at(199.8, 140.2)],
      yourBank: [at(126, 258), at(160.2, 179.8)],
      theirBank: [at(234, 258), at(199.8, 179.8)],
    } satisfies Record<Line, [Point, Point]>,
    /** The balloon of each party in the order of ACTORS, and where its leader ends. The wide map prints names, with no leader. */
    names: [
      { at: at(38, 105), to: at(4, 71) },
      { at: at(51, 20), to: at(70, 20) },
      { at: at(131, 160), to: at(152, 160) },
      { at: at(49, 268), to: at(70, 268) },
      { at: at(213, 268), to: at(234, 268) },
      { at: at(213, 60), to: at(234, 60) },
    ] as { at: Point; to?: Point }[],
    shop: at(339, 88),
    /** What the sender of the hop on show says: at the top of the narrow sheet, whatever `dy` is, and under the switch when wide. */
    says: { x: 180, y: 14 },
    /** The lens of figures 3 and 4: its two rings, how far its knob stands to the right, and how near a tap counts. */
    lens: { inner: 30, outer: 33, knob: 45, tap: 44 },
    /** Its middle, where that isn't the middle of the party: on the words of the phone, and clear of them on your finger. */
    lensOn: { you: at(18, 60), app: at(98, 52) } as Partial<Record<Actor, Point>>,
  }
}

const at = (x: number, y: number): Point => ({ x, y })

const wide: ReturnType<typeof narrow> = {
  scale: 1.6,
  parties: {
    you: at(0, 133),
    app: at(190, 139.2),
    switch: at(440, 200),
    yourBank: at(190, 316),
    theirBank: at(690, 316),
    shopApp: at(690, 120),
  },
  screen: at(190, 120),
  smallBank: at(248, 78),
  book: at(730, 142),
  speaker: at(822, 123),
  yourChangePaise: at(190, 380),
  shopChangePaise: at(690, 380),
  lines: {
    you: [at(57.6, 133), at(145, 133)],
    app: [at(235, 150), at(408.3, 168.3)],
    shopApp: [at(645, 150), at(471.7, 168.3)],
    yourBank: [at(235, 300), at(408.3, 231.7)],
    theirBank: [at(645, 300), at(471.7, 231.7)],
  },
  names: [at(44, 66), at(190, 28), at(440, 128), at(190, 250), at(690, 250), at(690, 54)].map((place) => ({ at: place })),
  shop: at(822, 180),
  says: at(440, 316),
  lens: { inner: 48, outer: 52.8, knob: 66, tap: 70 },
  lensOn: { you: at(53, 133), app: at(190, 120) },
}

export type Places = ReturnType<typeof narrow>

/** Where everything on the party map stands, in both drawings. Your side is on the left and the shop's on the right. */
export const partyPlaces = (dy: number): Record<Layout['name'], Places> => ({ narrow: narrow(dy), wide })

/** Which line a hop goes over. */
export const lineOf = ({ from, to }: { from: Actor; to: Actor }): Line =>
  from === 'you' || to === 'you' ? 'you' : ((from === 'switch' ? to : from) as Line)

/** The way a hop goes on the map, from its sender to its receiver. */
export function routeOf({ lines }: Places, hop: { from: Actor; to: Actor }): [Point, Point] {
  const line = lineOf(hop)
  const [far, near] = lines[line]
  return hop.from === line ? [far, near] : [near, far]
}

/** Where the middle of the lens stands on each party, in the order of ACTORS. */
export const lensStops = ({ lensOn, parties }: Places) => ACTORS.map((actor) => lensOn[actor] ?? parties[actor])

/** The party under a tap, or null for a tap on the empty sheet or on whatever stands under the map. */
export function partyAt(places: Places, point: Point): Actor | null {
  const stops = lensStops(places)
  const i = nearest(stops, point)
  return Math.hypot(stops[i]!.x - point.x, stops[i]!.y - point.y) <= places.lens.tap ? ACTORS[i]! : null
}
