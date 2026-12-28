// Not ported. Which words a figure gives a state. These functions return keys and numbers, and strings/en.ts has the
// words under the same keys, so tests/blood/essay.test.ts can check a sentence in every state that shows it.
import { distanceKm, MAP, type Place } from './map'
import type { MatchResult } from './match'
import type { Point } from './types'

/** How near the middle of a place still counts as being in it, in km. The city is wider than the towns. */
const reach = ({ id }: Place) => (id === 'city' ? 14 : 6)

/** Figures 1 and 7: where a point is. `km` is null inside the nearest place, and otherwise whole km from its middle. */
export function whereabouts(point: Point): { place: Place['id']; km: number | null } {
  const [nearest] = MAP.places.map((place) => ({ place, km: distanceKm(place, point) })).sort((a, b) => a.km - b.km)
  const { place, km } = nearest!
  return { place: place.id, km: km <= reach(place) ? null : Math.round(km) }
}

/**
 * Figure 1's caption. `nobody`: everyone who passes lives outside the circle. `everybody-suits`: the group rules nobody
 * out, which is so for AB positive only. `some-suit`: any other state, with at least one person in the circle.
 */
export function matchCaption({ donors, compatible, inRadius }: MatchResult['counts']) {
  if (inRadius === 0) return 'nobody'
  return compatible === donors ? 'everybody-suits' : 'some-suit'
}
