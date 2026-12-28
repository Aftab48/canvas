/**
 * What Android does with an alert. This is a model: a table of documented rules for an app like Pager on Android 17,
 * not a recording of a phone. Every row names the page it came from. Where no page says, the row says 'unknown'.
 */
import type { FaultId } from './run'
import { MODEL, cite, type Citation } from './sources'

/** What the phone is doing. The first four are the choices in figure 1. */
export type PhoneState = 'locked' | 'in-use' | 'dnd' | 'saver' | 'dozing'

/**
 * - `ordinary`: a normal-priority push that posts a default-importance notification. For comparison only, because
 *   Pager never sends one.
 * - `call`: a high-priority push that starts a call service, which posts a call notification with a full-screen intent
 *   on a high-importance channel. This is what Pager sends.
 */
export type Alert = 'ordinary' | 'call'

/**
 * What the owner sees.
 * - `full-screen`: the call takes over the screen, waking it if it was off.
 * - `banner`: a strip at the top with answer and decline. See `bannerMs` for how long it stays. Without the full-screen
 *   permission it also comes on a locked phone, first in the lock screen's list, and on a phone whose screen is off,
 *   where only the always-on display lights up.
 * - `notification`: a line in the notification list or on the lock screen, with no banner.
 * - `silent`: held back by Do Not Disturb. It is in the notification list, with no sound, banner or full screen.
 * - `delayed`: nothing now. It arrives when the phone wakes or opens a maintenance window: see `deliver`.
 * - `may-be-delayed`: it can arrive late, and how late is up to the phone maker.
 * - `no-call`: nothing ever shows.
 * - `unknown`: no official page says. Show that; never a guess.
 */
export type Result =
  | 'full-screen'
  | 'banner'
  | 'notification'
  | 'silent'
  | 'delayed'
  | 'may-be-delayed'
  | 'no-call'
  | 'unknown'

/** What the owner hears or feels. `alert` is the short sound of an ordinary notification. */
export type Sound = 'ringtone' | 'alert' | 'vibrate' | 'none' | 'unknown'

/**
 * How strong a rule is, strongest first: a page says it; it was read in Android's published code; it follows from
 * documented statements but no page says it in one place; nobody says.
 */
export type Basis = 'documented' | 'platform-source' | 'inferred' | 'unknown'

/** One rule of the model. */
export interface OsRule {
  id: OsRuleId
  /** The result it sets. 'as-screen' means the alert goes through and the screen's own row decides. */
  result: Result | 'as-screen'
  /** The sound it sets, or null when it leaves the sound alone. */
  sound: Sound | null
  basis: Basis
  /** Whether the outcome depends on the phone maker. */
  variesByMaker: boolean
  /** The Android version the rule was checked for. */
  android: typeof MODEL.android
  /** The pages it rests on, each with its title, address and exact words. Never empty. */
  citations: Citation[]
}

type Row = Omit<OsRule, 'id' | 'android' | 'variesByMaker'> & { variesByMaker?: true }

const rows = {
  // Phone state by alert.
  'locked/ordinary': {
    result: 'notification',
    sound: 'alert',
    basis: 'documented',
    citations: [cite('pushPriority', 'Normal priority messages are delivered immediately when the device is not sleeping.')],
  },
  'locked/call': {
    result: 'full-screen',
    sound: 'ringtone',
    basis: 'documented',
    citations: [cite('fullScreenLimits', 'Launch FSI')],
  },
  'in-use/ordinary': {
    result: 'notification',
    sound: 'alert',
    basis: 'documented',
    citations: [cite('notificationManager', 'makes noise, but does not visually intrude')],
  },
  'in-use/call': {
    result: 'banner',
    sound: 'ringtone',
    basis: 'documented',
    citations: [
      cite('notificationBuilder', 'will appear persistently until the user dismisses or snoozes it'),
      cite('fullScreenLimits', 'Persistent heads-up notification (HUN) with pill buttons'),
    ],
  },
  'dnd/ordinary': {
    result: 'silent',
    sound: 'none',
    basis: 'documented',
    citations: [cite('aboutNotifications', 'which silences sound and vibration for all notifications')],
  },
  'dnd/call': {
    result: 'silent',
    sound: 'none',
    basis: 'platform-source',
    citations: [
      cite('aboutNotifications', 'which silences sound and vibration for all notifications'),
      cite('dndDefaults', '.showVisualEffect(VISUAL_EFFECT_FULL_SCREEN_INTENT, false)'),
    ],
  },
  'dnd-allowed/call': {
    result: 'as-screen',
    sound: null,
    basis: 'documented',
    citations: [
      cite('notificationManager', 'Users can additionally specify packages that can bypass this interruption filter.'),
    ],
  },
  'saver/ordinary': {
    result: 'may-be-delayed',
    sound: 'alert',
    basis: 'documented',
    variesByMaker: true,
    citations: [
      cite('batterySaver', 'Background apps do not have network access.'),
      cite('batterySaver', 'The device manufacturer determines the precise restrictions imposed.'),
    ],
  },
  'saver-exempt/call': {
    result: 'as-screen',
    sound: null,
    basis: 'inferred',
    variesByMaker: true,
    citations: [cite('backgroundStarts', 'The user turns off battery optimizations for your app.')],
  },
  'saver/call': {
    result: 'unknown',
    sound: 'unknown',
    basis: 'unknown',
    variesByMaker: true,
    citations: [cite('batterySaver', 'The device manufacturer determines the precise restrictions imposed.')],
  },
  'dozing/ordinary': {
    result: 'delayed',
    sound: 'none',
    basis: 'documented',
    citations: [cite('powerLimits', 'Normal priority: Deferred to doze maintenance window')],
  },
  'dozing/call': {
    result: 'full-screen',
    sound: 'ringtone',
    basis: 'documented',
    citations: [cite('powerLimits', 'High priority: No execution limits'), cite('fullScreenLimits', 'Launch FSI')],
  },
  // Conditions on top, for a call.
  'fsi-denied': {
    result: 'banner',
    sound: null,
    basis: 'documented',
    citations: [
      cite('notificationBuilder', 'this notification will only be persistent for 60 seconds'),
      cite('fullScreenLimits', 'HUN with pill buttons shows up first in the list for 60s'),
    ],
  },
  'ringer-vibrate': {
    result: 'as-screen',
    sound: 'vibrate',
    basis: 'inferred',
    citations: [cite('ringerModes', 'Ringer mode that will be silent and will vibrate.')],
  },
  'ringer-silent': {
    result: 'as-screen',
    sound: 'none',
    basis: 'inferred',
    citations: [cite('ringerModes', 'Ringer mode that will be silent and will not vibrate.')],
  },
  downgraded: {
    result: 'no-call',
    sound: 'none',
    basis: 'documented',
    citations: [
      cite('backgroundStarts', 'attempting to start one results in a ForegroundServiceStartNotAllowedException'),
    ],
  },
  'downgraded-exempt': {
    result: 'as-screen',
    sound: null,
    basis: 'inferred',
    citations: [cite('backgroundStarts', 'The user turns off battery optimizations for your app.')],
  },
  'downgraded-dozing': {
    result: 'no-call',
    sound: 'none',
    basis: 'documented',
    citations: [cite('powerLimits', 'Normal priority: Deferred to doze maintenance window')],
  },
  'downgraded-dozing-exempt': {
    result: 'unknown',
    sound: 'unknown',
    basis: 'unknown',
    citations: [cite('powerLimits', 'Normal priority: Deferred to doze maintenance window')],
  },
  'app-restricted': {
    result: 'no-call',
    sound: 'none',
    basis: 'documented',
    citations: [
      cite('restrictedApps', 'foreground services cannot be started unless an app activity is in the foreground'),
    ],
  },
  // Android's page covers how an app leaves the stopped state. That it cannot ring until then is Pager's own README.
  stopped: {
    result: 'no-call',
    sound: 'none',
    basis: 'documented',
    citations: [
      cite('stoppedApps', 'Apps should only be removed from the stopped state through direct or indirect user action.'),
      cite('pager', "Android won't let the app ring again until you open it."),
    ],
  },
  'dnd-total': {
    result: 'silent',
    sound: 'none',
    basis: 'platform-source',
    citations: [cite('notificationManager', 'all notifications are suppressed and all audio streams')],
  },
} satisfies Record<string, Row>

/** A row of the model: phone state and alert type, or a condition laid on top. */
export type OsRuleId = keyof typeof rows

/** The whole model, in reading order: the state-by-alert rows first, then the conditions. */
export const OS_RULES: readonly OsRule[] = (Object.entries(rows) as [OsRuleId, Row][]).map(([id, row]) => ({
  variesByMaker: false,
  ...row,
  id,
  android: MODEL.android,
}))

const RULE = Object.fromEntries(OS_RULES.map((rule) => [rule.id, rule])) as Record<OsRuleId, OsRule>

/** How long a call banner stays without the full-screen permission, in ms. */
export const DENIED_BANNER_MS = 60_000

/** Conditions laid over the phone's state. All are optional, and the defaults are Pager's own setup. */
export interface Modifiers {
  /** What the screen is doing under Do Not Disturb or Battery Saver. Default 'locked'. Ignored in other states. */
  screen?: 'locked' | 'in-use'
  /** The owner has let the app through Do Not Disturb. Default false. Only matters in 'dnd'. */
  dndAllowsApp?: boolean
  /** Do Not Disturb is set to total silence or alarms only, which beats `dndAllowsApp`. Default false. */
  dndTotal?: boolean
  /** The app is exempt from battery optimisation. Default true, because Pager asks for it. Say so in figure 1. */
  batteryExempt?: boolean
  /** The full-screen permission is off. Default false. */
  fsiDenied?: boolean
  /** The ringer switch. Default 'on'. */
  ringer?: 'on' | 'vibrate' | 'silent'
  /** Google lowered the push from high to normal priority. Default false. */
  downgraded?: boolean
  /** The owner restricted the app's battery use. Default false. */
  appRestricted?: boolean
  /** The owner force-stopped the app and has not opened it since. Default false. */
  stopped?: boolean
}

export interface Presentation {
  state: PhoneState
  alert: Alert
  /** What the owner sees. */
  result: Result
  /** What the owner hears or feels, at the moment the alert shows. */
  sound: Sound
  /** How long a banner stays, in ms. Null for a banner that stays until dealt with, and for every other result. */
  bannerMs: number | null
  /**
   * When the push reaches the app. `never`: it expires first, or the app is force-stopped. A call whose service Android
   * refuses to start still says `now`, because its push arrived: `run` drops it one handover later, at 'start'.
   */
  delivery: 'now' | 'later' | 'maybe-later' | 'never' | 'unknown'
  /** The weakest basis among the rules used. Below 'documented', the wording must say so. */
  basis: Basis
  /** Whether the outcome depends on the phone maker. With `result: 'unknown'`, this is the verdict to show. */
  variesByMaker: boolean
  /** The rule that settled what the owner sees, or null when the model has no row for the combination. */
  decidedBy: OsRuleId | null
  /** Every rule used, in the order applied, each with its sources. Empty when `decidedBy` is null. */
  rules: OsRule[]
  /** For a call that does not get through: what stopped it, in the terms of `run`. Otherwise null. */
  fault: FaultId | null
}

const STRENGTH: readonly Basis[] = ['documented', 'platform-source', 'inferred', 'unknown']

const DELIVERY: Partial<Record<Result, Presentation['delivery']>> = {
  delayed: 'later',
  'may-be-delayed': 'maybe-later',
  'no-call': 'never',
  unknown: 'unknown',
}

/**
 * What an alert becomes on a phone in this state. Figure 1, and the phone in figure 6 through `run`.
 *
 * Rules apply in the order Android applies them: does it arrive, does Do Not Disturb hold it back, what is the screen
 * doing, is the full-screen permission there, and last the ringer. Never throws; an unknown stays 'unknown'.
 */
export function present(state: PhoneState, alert: Alert, modifiers: Modifiers = {}): Presentation {
  const {
    screen = 'locked',
    dndAllowsApp = false,
    dndTotal = false,
    batteryExempt = true,
    fsiDenied = false,
    ringer = 'on',
    downgraded = false,
    appRestricted = false,
    stopped = false,
  } = modifiers

  const used: OsRuleId[] = []
  const finish = (fault: FaultId | null = null): Presentation => {
    const rules = used.map((id) => RULE[id])
    const decider = rules.findLast((rule) => rule.result !== 'as-screen')
    const result = (decider?.result ?? 'unknown') as Result
    const strength = rules.map((rule) => STRENGTH.indexOf(rule.basis))
    return {
      state,
      alert,
      result,
      sound: rules.findLast((rule) => rule.sound !== null)?.sound ?? 'unknown',
      bannerMs: decider?.id === 'fsi-denied' ? DENIED_BANNER_MS : null,
      delivery: fault === 'start-refused' ? 'now' : (DELIVERY[result] ?? 'now'),
      basis: rules.length ? STRENGTH[Math.max(...strength)]! : 'unknown',
      variesByMaker: rules.some((rule) => rule.variesByMaker),
      decidedBy: decider?.id ?? null,
      rules,
      fault,
    }
  }
  /** Uses a rule that settles the matter. */
  const end = (id: OsRuleId, fault: FaultId | null = null) => {
    used.push(id)
    return finish(fault)
  }
  const addRinger = () => {
    if (ringer !== 'on') used.push(`ringer-${ringer}`)
  }

  if (alert === 'ordinary') {
    // The model's conditions describe calls. Rather than guess what these do to an ordinary alert, say nothing.
    if (stopped || appRestricted || (state === 'dnd' && dndAllowsApp && !dndTotal)) return finish()
    used.push(state === 'dnd' && dndTotal ? 'dnd-total' : `${state}/ordinary`)
    if (state !== 'dnd' && state !== 'dozing') addRinger()
    return finish()
  }

  // Does it arrive, and may the app start its call service?
  if (stopped) return end('stopped', 'app-stopped')
  if (appRestricted) return end('app-restricted', 'start-refused')
  if (downgraded && state === 'dozing')
    return batteryExempt ? end('downgraded-dozing-exempt') : end('downgraded-dozing', 'push-expired')
  if (downgraded && !batteryExempt) return end('downgraded', 'start-refused')
  if (downgraded) used.push('downgraded-exempt')
  if (state === 'saver' && !batteryExempt) return end('saver/call')
  if (state === 'saver') used.push('saver-exempt/call')

  // Does Do Not Disturb hold it back?
  if (state === 'dnd' && dndTotal) return end('dnd-total', 'not-noticed')
  if (state === 'dnd' && !dndAllowsApp) return end('dnd/call', 'not-noticed')
  if (state === 'dnd') used.push('dnd-allowed/call')

  // What the screen is doing, then the permission, then the ringer.
  used.push(`${state === 'dnd' || state === 'saver' ? screen : state}/call`)
  if (fsiDenied) used.push('fsi-denied')
  addRinger()
  return finish()
}
