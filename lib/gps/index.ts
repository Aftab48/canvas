/**
 * Position fixes on a flat map, for the essay "How your phone finds you".
 *
 *   import * as gps from '@/lib/gps'
 *
 * Units: metres for every distance, seconds for every time, degrees for every angle. The clock error found by
 * `solve` is a distance (`bias`, metres); `nanoseconds(bias)` turns it into billionths of a second for display.
 * World coordinates may be stage coordinates as they are, y down included.
 *
 * The usual chain, cheap enough for every pointer move:
 *
 *   const signals = gps.measure(satellites, phone, { clockError, sigma: 5, seed })
 *   const fix = gps.solve(satellites, signals.map((s) => s.range), { sigma: 5, start: phone })
 *   const ellipse = gps.uncertainty(fix.covariance, 0.95)
 *
 * Nothing throws. `fix.ok` and `ellipse.ok` say whether there is something to draw, and `status` says why not.
 *
 * What each figure asks for:
 *
 * 1. Drag the satellites. State: four satellites, the noise seed. `judgeLayout` runs the chain above and gives the dot,
 *    the ellipse, the miss and the verdict, and `layoutCaption` picks the caption. Four satellites in a line have a
 *    mirror answer, which `otherFix` finds.
 * 2. One distance, one circle. State: one satellite. `travelTime(satellite, phone)` is the time readout, and
 *    `range(time)` the distance readout and the radius of the circle.
 * 3. Three circles, one point. State: three satellites, the phone. The clock is perfect here:
 *    `solve(satellites, ranges, { knownClockError: 0, start: phone })`. `otherFix` with the same options is not null
 *    when the satellites line up and two points fit. `crossings` marks where two circles cross.
 * 4. Turn time into distance. State: a timing error of 0 to 1,000 billionths. `range(error * NANOSECOND)` is the
 *    distance error, and `measuredRange(satellite, phone, { clockError })` the radius of the wrong circle.
 * 5. Fix the phone's clock. State: the slider, whether "Solve" was pressed, the step shown. `correctClock` gives the
 *    three radii, the gap and the verdict for the slider. `solve(..., { start: { x, y, bias: 0 } }).iterations` gives
 *    the dot, the radii and the misfit for every step, starting from the oversized circles. Put the phone well inside
 *    the triangle of the satellites. The first step takes off too much, so the circles then grow back.
 * 6. Bunch them up. State: the satellites, the noise seed. `layoutOval` gives an ellipse that does not flicker with
 *    the noise, because it comes from exact ranges. `dilution.horizontal / bestDilution(n)` is "times worse", `fan` the
 *    part of the sky filled. Fixes from several seeds make the cloud.
 * 7. Walk into the city. State: the phone, reflections, Wi-Fi and cell help. `measure` with `buildings` and
 *    `reflections` runs `visible` for each satellite and gives the line to draw, the detour and the range, null when
 *    blocked. `solve` takes the nulls, and `coarse: coarseEstimate(phone, sigma, seed)` when the help is on.
 *    `isInside(ellipse, fix.estimate, phone)` is false when the phone is confidently wrong. `isIndoors` says so.
 *
 * Where things may stand while they are dragged is in `place.ts`: `alongRay` (1), `apart` (2 and 3), `ontoLine` (3)
 * and `bunch` (6). `oclock` (1 and 6) says where a satellite stands in words. Which verdict and which caption a state
 * gets is in `judge.ts`, as keys to the words in `strings/en.ts`.
 */
export * from './range'
export * from './measure'
export * from './solve'
export * from './uncertainty'
export * from './circles'
export * from './visible'
export * from './place'
export * from './judge'

// phone-location figure 2: begin
export * from './one-signal'
// phone-location figure 2: end
// phone-location figure 3: begin
export * from './one-place'
// phone-location figure 3: end
// phone-location figure 4: begin
export * from './too-far'
// phone-location figure 4: end
// phone-location figure 5: begin
export * from './judge-clock'
// phone-location figure 5: end
// phone-location figure 6: begin
export * from './ring'
// phone-location figure 6: end
// phone-location figure 7: begin
export * from './city-fix'
// phone-location figure 7: end
