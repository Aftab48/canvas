/**
 * When a push reaches a sleeping phone. The rules are Firebase's and Android's; the times are the default values in
 * Android 17's published code, which a phone maker is bound to follow in scheme but which no guide promises.
 */
import { TIMES } from './run'

const MINUTE = 60_000
const HOUR = 60 * MINUTE

/** Firebase's longest and default lifetime for a message: 4 weeks, in ms. Also the furthest `deliver` will look. */
export const LONGEST_LIFETIME_MS = 28 * 24 * HOUR

/**
 * How Doze spaces its maintenance windows: Android 17's default values, in ms apart from the factors. Label them as
 * defaults wherever they show, with `SOURCES.dozeDefaults`. Sleeps last 1, 2, 4 and then always 6 hours. Windows last
 * at most 5 and then 10 minutes, and can end early, so draw them short.
 */
export const DOZE_DEFAULTS = {
  firstSleepMs: HOUR,
  sleepFactor: 2,
  longestSleepMs: 6 * HOUR,
  firstWindowMs: 5 * MINUTE,
  windowFactor: 2,
  longestWindowMs: 10 * MINUTE,
} as const

/** One maintenance window, with the sleep before it. Times are on the caller's timeline, in ms. */
export interface DozeWindow {
  index: number
  sleepStartMs: number
  /** When the window opens, which is also when the sleep before it ends. */
  startMs: number
  /** When it closes at the latest. */
  endMs: number
}

/**
 * The maintenance windows that open before `untilMs`, for a phone that starts dozing at `fromMs`. Covers at most 8
 * weeks, so a stray number cannot hang the page.
 */
export function dozeWindows(fromMs: number, untilMs: number): DozeWindow[] {
  const windows: DozeWindow[] = []
  const end = Math.min(untilMs, fromMs + 2 * LONGEST_LIFETIME_MS)
  let sleepStartMs = fromMs
  let sleep: number = DOZE_DEFAULTS.firstSleepMs
  let open: number = DOZE_DEFAULTS.firstWindowMs
  while (sleepStartMs + sleep < end) {
    const startMs = sleepStartMs + sleep
    const endMs = startMs + open
    windows.push({ index: windows.length, sleepStartMs, startMs, endMs })
    sleepStartMs = endMs
    sleep = Math.min(DOZE_DEFAULTS.longestSleepMs, sleep * DOZE_DEFAULTS.sleepFactor)
    open = Math.min(DOZE_DEFAULTS.longestWindowMs, open * DOZE_DEFAULTS.windowFactor)
  }
  return windows
}

/** A push message. */
export interface Push {
  priority: 'normal' | 'high'
  /** When the server sends it, in ms on the timeline. */
  sentMs: number
  /** How long it is worth delivering, in ms. Past that it is dropped, never late. Default 4 weeks, as in Firebase. */
  lifetimeMs?: number
  /** What the app shows for it. A call lights the screen. Default 'notification'. */
  shows?: 'notification' | 'call'
  /**
   * Google has taken the privilege away, so a high priority is treated as normal. A switch, not a counter: the
   * documentation gives no number of messages, only that it judges 7 days of messages that showed nothing.
   * This is the rule for any app. No page says whether it holds for one exempt from battery limits, as Pager asks to
   * be, so `present` answers 'unknown' for that case.
   */
  downgraded?: boolean
}

/** The two alerts figure 4 sends. Add `sentMs`. */
export const PUSHES = {
  /** An ordinary alert, with Firebase's default lifetime. */
  ordinary: { priority: 'normal', lifetimeMs: LONGEST_LIFETIME_MS, shows: 'notification' },
  /** Pager's call: high priority and worthless after a minute. */
  call: { priority: 'high', lifetimeMs: TIMES.pushLifetimeMs, shows: 'call' },
} as const satisfies Record<string, Omit<Push, 'sentMs'>>

/** When the phone sleeps. Dozing here means full Doze: still, unplugged, screen off. */
export interface SleepingPhone {
  /** When Doze begins, in ms. No page says how long a phone takes to get there, so start the clock here. */
  dozesFromMs: number
  /** When it is moved, switched on or plugged in, in ms. Null or left out: it sleeps on. */
  wakesMs?: number | null
}

export interface Timeline {
  /** The right-hand end of the drawing, in ms. */
  untilMs: number
}

export interface Delivery {
  ok: true
  /**
   * How it stands at `untilMs`.
   * - `delivered`: it reached the phone at `atMs`.
   * - `expired`: its lifetime ran out at `atMs`, and it was dropped.
   * - `waiting`: neither yet. `atMs` says when it will be delivered or dropped.
   */
  status: 'delivered' | 'expired' | 'waiting'
  atMs: number
  /** From sending to `atMs`, in ms. The whole wait, even when `status` is 'waiting'. */
  waitMs: number
  /**
   * What lets it through at `atMs`, or null if it is dropped first. Also set while it is waiting.
   * - `awake`: the phone was not dozing when it was sent.
   * - `high-priority`: it was allowed to wake the phone.
   * - `maintenance-window`: a window was open, or opened.
   * - `phone-woke`: the phone left Doze first.
   */
  via: 'awake' | 'high-priority' | 'maintenance-window' | 'phone-woke' | null
  /** The index in `windows` of the one that let it through. Null when none did, or not before `untilMs`. */
  window: number | null
  /** The priority Firebase acts on, after any downgrade. */
  treatedAs: 'normal' | 'high'
  /** Who holds it until `atMs`: Firebase's servers, not the phone. Null when there was no wait. */
  heldBy: 'push-network' | null
  /**
   * The phone just after delivery. `unstated` after a call that lights the screen: do not draw it as asleep or awake,
   * because the pages do not settle that. Null when nothing was delivered by `untilMs`.
   */
  phoneAfter: 'dozing' | 'awake' | 'unstated' | null
  /** The windows to draw, cut short at `untilMs` or when the phone wakes. */
  windows: DozeWindow[]
}

/** Why there is no answer: a time that is not a number, is negative or is over 4 weeks, or a phone that wakes before it dozes. */
export type DeliveryResult = Delivery | { ok: false; problem: 'bad-time' }

const isInRange = (ms: number) => ms >= 0 && ms <= LONGEST_LIFETIME_MS

/**
 * When one push reaches a phone, for figure 4. Call it once per alert with the same phone and timeline. A normal push
 * waits for a maintenance window or for the phone to wake; a high-priority one goes through at once.
 */
export function deliver(alert: Push, phone: SleepingPhone, timeline: Timeline): DeliveryResult {
  const { sentMs, lifetimeMs = LONGEST_LIFETIME_MS, shows = 'notification' } = alert
  const { dozesFromMs } = phone
  const wakesMs = phone.wakesMs ?? Infinity
  const { untilMs } = timeline
  if (![sentMs, lifetimeMs, dozesFromMs, untilMs, phone.wakesMs ?? 0].every(isInRange) || wakesMs < dozesFromMs)
    return { ok: false, problem: 'bad-time' }

  const treatedAs = alert.downgraded ? 'normal' : alert.priority
  const all = dozeWindows(dozesFromMs, wakesMs)

  let atMs = sentMs
  let via: Delivery['via'] = 'awake'
  let window: number | null = null
  if (sentMs >= dozesFromMs && sentMs < wakesMs) {
    if (treatedAs === 'high') via = 'high-priority'
    else {
      // The window open now, or else the next one. The end of a window is outside it.
      const next = all.find(({ endMs }) => endMs > sentMs)
      via = next ? 'maintenance-window' : 'phone-woke'
      window = next?.index ?? null
      atMs = next ? Math.max(sentMs, next.startMs) : wakesMs
    }
  }

  const expired = atMs - sentMs > lifetimeMs
  if (expired) [atMs, via, window] = [sentMs + lifetimeMs, null, null]
  const waiting = atMs > untilMs
  return {
    ok: true,
    status: waiting ? 'waiting' : expired ? 'expired' : 'delivered',
    atMs,
    waitMs: atMs - sentMs,
    via,
    window: waiting ? null : window,
    treatedAs,
    heldBy: atMs > sentMs ? 'push-network' : null,
    phoneAfter:
      waiting || via === null
        ? null
        : via === 'awake' || via === 'phone-woke'
          ? 'awake'
          : shows === 'call'
            ? 'unstated'
            : 'dozing',
    windows: all
      // One that opens exactly as the drawing ends is kept, because an alert can be delivered in it.
      .filter(({ startMs }) => startMs <= untilMs)
      .map((one) => ({ ...one, endMs: Math.min(one.endMs, wakesMs, untilMs) })),
  }
}
