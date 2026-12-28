/**
 * The logic behind "How a phone decides to ring": Pager's own rules, its relay from server to voice, and a documented
 * model of Android 17. Import it as `import * as ring from '@/lib/ring'`. Everything is pure and returns identifiers
 * and numbers; words come from strings/en.ts, except quoted data (outcomes, labels, page titles and quotes).
 *
 * What each figure asks for:
 *
 * 1. Flip the phone's state. Default: `present('locked', 'call')`, a full-screen ring. The reader picks locked, in-use,
 *    dnd or saver and triggers a call. `landed(present(state, 'call'))` says how the call lands and which verdict it
 *    gets, and `variesByMaker` and `basis` say how sure it is. `rules[].citations` hold the pages. Battery Saver
 *    assumes the app is exempt from battery limits, as Pager asks to be: the figure must say so. There `decidedBy` is
 *    the locked phone's own row, so key those words on `state`, or on `rules[0].id`, which is 'saver-exempt/call'.
 *    With `batteryExempt: false` the result is 'unknown', which means "depends on the phone maker".
 *
 * 2. Follow the ring. Default: `run({})`, where all five handovers are done. A stepper walks
 *    `attempts[0].handovers`. To let the reader cut one, pass `first: { fault: CUTS[handover] }`; `droppedAt`,
 *    `reached`, `recorded` and `ending` give the verdict. `TIMES` has the limits to label.
 *
 * 3. Should it ring at all? State is a `Controls`; the figure calls `decide(...fromControls(state))`. Highlight
 *    `rule`, show `outcome` unchanged, and draw the list from `checks`. `minutesOf` and `isQuiet` place quiet hours.
 *
 * 4. Wake a sleeping phone. The reader places two alerts, `{ ...PUSHES.ordinary, sentMs }` and
 *    `{ ...PUSHES.call, sentMs }`. One `deliver(alert, { dozesFromMs: 0 }, { untilMs })` each gives `status`, `atMs`,
 *    `via` and the `windows` to draw. `downgraded: true` shows the privilege taken away. Label the times as Android's
 *    defaults, with `SOURCES.dozeDefaults`.
 *
 * 5. Beat the deadline. State is four lengths and an order; `budget(lengths, order)` returns the bars, the window,
 *    `verdict` and `brokenBy`. Default: `EXAMPLE_STEPS`, which are in time when the call shows first and too late when
 *    the voice does. Call the window the documented limit, with `WINDOW_SOURCE`.
 *
 * 6. Miss the call. Default: `run({ first: { response: 'ignore' } })`: rings, rings again, becomes a message at 4:20.
 *    The reader picks a `ResponseId`. The earlier controls all fit in: pass what `decide` returned as `decision`, what
 *    `present(state, 'call', modifiers)` returned as `phone`, and `budget`'s `fault` as `first.fault`, in a
 *    list if the reader can cut a handover too. When `second` is given, give it the same `fault`: only a missing
 *    `second` copies `first`. Draw each attempt's `ring`, then `ending`.
 *
 * Speed, measured in Node on the build machine: `deliver` takes about 5 microseconds a call and the others 1 or less,
 * and the first call of each stays under half a millisecond. All of them can run on every pointer move.
 */
export * from './budget'
export * from './decide'
export * from './deliver'
export * from './present'
export * from './run'
export * from './sources'
export * from './words'

// phone-ring figure 2: begin
export * from './relay'
// phone-ring figure 2: end
// phone-ring figure 3: begin
export * from './doors'
// phone-ring figure 3: end
// phone-ring figure 4: begin
export * from './night'
// phone-ring figure 4: end
// phone-ring figure 5: begin
export * from './race'
// phone-ring figure 5: end
// phone-ring figure 6: begin
export * from './playout'
// phone-ring figure 6: end
