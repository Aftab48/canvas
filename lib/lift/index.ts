/**
 * The logic behind "How a lift decides where to stop": one simulation of lifts and people in whole seconds, and a few
 * things read off it. Import it as `import * as lift from '@/lib/lift'`. Everything is pure and returns identifiers
 * and numbers; words come from strings/en.ts. Lifts count from 0, and floors from 0, the ground.
 *
 * The rule and the timings are a model. What is documented and what is our choice is marked in the comments and, rule
 * by rule, in the research notes. No maker's system works exactly like this.
 *
 * What each figure asks for:
 *
 * 1. Press the button. `simulate({ top: 8 }, [{ floor: 8, riders: [0] }], rule, [{ at: 0, from: 3, to }])`, with
 *    'collective' for a lift that passes and 'nearest' for one that stops for you. `to` is 7 for up and 0 for down.
 *    The same second at home holds for 6, 7 and 8, not for 4 and 5.
 * 2. Three rules, three callers. One lift on 4 and calls from 6, 2 and 8 at 0, 1 and 2 s, all to the ground, under
 *    'first', 'nearest' and 'collective'. Step through `moments`.
 * 3. Wait on the eighth floor. Somebody on 8 at 1 s, and `stream(every, 600)`. `every` is what the reader changes.
 * 4. Count what a stop costs. `trip(0, 10, stops, speed)`.
 * 5. Which lift should answer? `assign(lifts, floor, going)`, and `simulate` with one lift alone to watch it come.
 *    `pressFloor` and `moveLift` change the lifts.
 * 6. Say your floor first. One `crowd` under 'collective' and 'grouped', and `compare` for who gains and who loses.
 * 7. Run the building. `crowd` and `simulate` with everything open to the reader.
 *
 * Which words a state gets is in tell.ts, one function a figure.
 *
 * To draw any run, call `look(run, time)` with the figure's one clock. For a trip, `placeAt(track, 0, time)`. Which place
 * people take in a lift and in a queue is in places.ts.
 *
 * Speed, in Node on the build machine while it was busy: 200 people take 1 ms, and 6 ms under 'grouped'. The slowest
 * case the figures can reach, three lifts swamped by 400 people under 'grouped', takes 22 ms. `look` takes 0.02 ms.
 */
export * from './assign'
export * from './compare'
export * from './crowd'
export * from './load'
export * from './look'
export * from './places'
export { simulate } from './simulate'
export type * from './simulate'
export * from './tell'
export { DOORS, FLOOR_METRES, FULL, PER_FLOOR, SPEED, START_STOP, runSeconds, travelled, type Shape } from './time'
export * from './track'
export * from './trip'

// lift figure 2: begin
// lift figure 2: end
// lift figure 3: begin
export * from './wait'
// lift figure 3: end
// lift figure 4: begin
export * from './ride'
// lift figure 4: end
// lift figure 5: begin
export * from './answer'
// lift figure 5: end
// lift figure 6: begin
export * from './steps'
// lift figure 6: end
// lift figure 7: begin
export * from './building'
// lift figure 7: end
