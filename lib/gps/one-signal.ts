import { nanoseconds, range, travelTime, type Point } from './range'

/** What one signal tells a phone, which is how far away the satellite is and nothing more. Figure 2. */
export interface OneSignal {
  /** How long it took, in billionths of a second. */
  took: number
  /** The distance that makes, in metres. The phone is somewhere on a circle this far round the satellite. */
  radius: number
  /** Five other places on that circle, in order round it from the phone. */
  others: Point[]
}

/**
 * @param full Up to this radius, in metres, the five and the phone stand evenly round the circle, a sixth of a turn apart.
 *   Of a larger circle only the part near the phone fits on a map, so there they draw together round the phone.
 */
export function oneSignal(satellite: Point, phone: Point, full = Infinity): OneSignal {
  const radius = range(travelTime(satellite, phone))
  const step = (Math.PI / 3) * Math.min(1, full / radius) ** 2
  const [x, y] = [phone.x - satellite.x, phone.y - satellite.y]
  const others = [1, 2, 3, -2, -1].map((steps) => {
    const [cos, sin] = [Math.cos(steps * step), Math.sin(steps * step)]
    return { x: satellite.x + x * cos - y * sin, y: satellite.y + x * sin + y * cos }
  })
  return { took: nanoseconds(radius), radius, others }
}
