export interface TooFar {
  /** What a distance error is as long as: nothing at all, a school ruler, part of a car, cars, or football pitches. */
  verdict: 'right' | 'ruler' | 'part-car' | 'cars' | 'pitches'
  /** How many cars, or how many pitches to the nearest half. 0 for the others. */
  count: number
}

/** A large car, in metres. */
const CAR = 5
/** A football pitch, in metres. */
export const PITCH = 100

/**
 * A distance error in metres, from 0 up, against things a reader has walked past. Figure 4.
 *
 * A ruler of 30 cm stands for one billionth of a second and no other, because two already make 60 cm.
 */
export function tooFar(metres: number): TooFar {
  if (metres === 0) return { verdict: 'right', count: 0 }
  if (metres < 0.45) return { verdict: 'ruler', count: 0 }
  if (metres < CAR) return { verdict: 'part-car', count: 0 }
  if (metres < PITCH / 2) return { verdict: 'cars', count: Math.round(metres / CAR) }
  return { verdict: 'pitches', count: Math.round((2 * metres) / PITCH) / 2 }
}

/** Which caption of figure 4 is true of it. Only pitches are on the drawing, so only they are worth a clause. */
export const tooFarCaption = ({ verdict }: TooFar) => (verdict === 'right' || verdict === 'pitches' ? verdict : 'too-far')
