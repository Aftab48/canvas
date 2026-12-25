/** Figure 7, "Walk into the city": what the phone makes of the signals that reach it there, and which words that gets. */
import { coarseEstimate, measure, type Signal } from './measure'
import { distance, type Point } from './range'
import { solve, type CoarseEstimate, type Covariance, type Estimate } from './solve'
import { isInside, uncertainty, type Ellipse } from './uncertainty'
import { isIndoors, type Building } from './visible'

export interface City {
  satellites: readonly Point[]
  buildings: readonly Building[]
}

/** What the model is told. None of it was measured, and the figure says so. */
export interface CityModel {
  /** Spread of the timing noise in metres, and the draw of it. */
  noise: { sigma: number; seed: number }
  /** How far out the phone expects each signal to be, in metres. More than the noise, because walls make some late. */
  trust: number
  /** Spread of the rough place from Wi-Fi and cell towers in metres, and the draw of it. */
  help: { sigma: number; seed: number }
  /** The chance that the oval holds the phone, 0 to 1. */
  confidence: number
}

/** Where the phone says it is. */
export interface CityDot {
  at: Estimate
  covariance: Covariance
  oval: Ellipse
  /** How far that is from where it is, in metres. */
  miss: number
  /** Whether the phone stands inside the oval round the dot. A late signal can put it outside. */
  isHeld: boolean
}

export type CityVerdict = 'no-fix-indoors' | 'no-fix' | 'wrong' | 'close' | 'off' | 'jumped'

export interface CityReading {
  verdict: CityVerdict
  /** One for each satellite, in their order. */
  signals: readonly Signal[]
  heard: number
  late: number
  blocked: number
  isIndoors: boolean
  /** The rough place, with the help on. */
  rough: CoarseEstimate | null
  /** The dot, with the help if that is on. Null when there is no fix. */
  dot: CityDot | null
  /** The dot that the satellites give by themselves. */
  alone: CityDot | null
}

/** By the whole metres that the readout prints, so that the words never disagree with the number beside them. */
const isClose = ({ miss }: CityDot) => Math.round(miss) < 10

function verdictOn(dot: CityDot | null, isInside: boolean): CityVerdict {
  if (!dot) return isInside ? 'no-fix-indoors' : 'no-fix'
  if (!dot.isHeld) return 'wrong'
  if (isClose(dot)) return 'close'
  return Math.round(dot.miss) > 30 ? 'jumped' : 'off'
}

/** What a phone at this place gets out of the satellites, and out of the help if that is on. */
export function judgeCity(
  { satellites, buildings }: City,
  phone: Point,
  { help, reflections }: { help: boolean; reflections: boolean },
  model: CityModel,
): CityReading {
  const signals = measure(satellites, phone, { ...model.noise, buildings, reflections })
  const ranges = signals.map(({ range }) => range)
  const solveWith = (coarse: CoarseEstimate | null): CityDot | null => {
    const fix = solve(satellites, ranges, { start: phone, sigma: model.trust, coarse })
    const oval = uncertainty(fix.covariance, model.confidence)
    if (!fix.ok || !oval.ok) return null
    const { estimate, covariance } = fix
    return { at: estimate, covariance, oval, miss: distance(estimate, phone), isHeld: isInside(oval, estimate, phone) }
  }
  const alone = solveWith(null)
  const rough = help ? coarseEstimate(phone, model.help.sigma, model.help.seed) : null
  const dot = rough ? solveWith(rough) : alone
  const inside = isIndoors(phone, buildings)
  const count = (state: Signal['state']) => signals.filter((signal) => signal.state === state).length
  return {
    verdict: verdictOn(dot, inside),
    signals,
    heard: signals.length - count('blocked'),
    late: count('reflected'),
    blocked: count('blocked'),
    isIndoors: inside,
    rough,
    dot,
    alone,
  }
}

/** Which caption figure 7 shows. A key of `phoneLocationFigure7.caption` in strings/en.ts. */
export type CityCaption =
  | 'help-only'
  | 'help-needed'
  | 'help-same'
  | 'help'
  | 'indoors'
  | 'too-few'
  | 'no-fix'
  | 'start'
  | 'outside'
  | 'shared'
  | 'late'
  | 'blocked'
  | 'clear'

/**
 * The caption for what the phone hears.
 * - With the help on it compares the two dots: `help-only` is a dot from the rough place alone, `help-needed` one that
 *   the satellites could not give, and `help-same` one that is as far off as theirs, in the metres a reader sees.
 * - `no-fix` is for enough signals from too few directions. No place in figure 7 comes to that.
 * - `outside`: the dot is off by more than the oval allows for, which only a late signal can do.
 * - `shared`: three or more are late, and the dot is close all the same, because the phone puts much of the delay down
 *   to its clock.
 *
 * @param isAtRest True until the reader has done something.
 */
export function cityCaption({ heard, late, blocked, isIndoors, rough, dot, alone }: CityReading, isAtRest: boolean): CityCaption {
  if (rough && dot) {
    if (!heard) return 'help-only'
    if (!alone) return 'help-needed'
    return Math.round(alone.miss) === Math.round(dot.miss) ? 'help-same' : 'help'
  }
  if (!dot) return isIndoors ? 'indoors' : heard < 3 ? 'too-few' : 'no-fix'
  if (isAtRest) return 'start'
  if (!dot.isHeld) return 'outside'
  if (late) return late >= 3 && isClose(dot) ? 'shared' : 'late'
  return blocked >= 2 ? 'blocked' : 'clear'
}
