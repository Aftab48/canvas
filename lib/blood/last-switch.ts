// Not ported. What figure 5 shows after a switch has moved: how each person stands, and which caption says so.
import { RULES, eligible, type Rule, type RulesResult } from './eligibility'

/** The number of a rule on its switch, in the key and in the circles it stops, from 1. */
export const ruleNumber = (rule: Rule) => RULES.indexOf(rule) + 1

export interface Standing {
  /**
   * `stopped`: a rule in force stops this person. `back`: nothing stops them now, and the rule that was switched off last was
   * all that did. `passes`: nothing stops them, and the last switch made no difference to that.
   */
  state: 'stopped' | 'back' | 'passes'
  /** The number of the first rule that stops them, or of the one that did until now. 0 for somebody who passes. */
  number: number
}

/**
 * How every donor of an `applyRules` result stands, in the same order.
 *
 * @param last the rule whose switch the reader moved last, or null if none has been touched
 */
export const standings = ({ donors }: Pick<RulesResult, 'donors'>, last: Rule | null, now: number): Standing[] =>
  donors.map(({ donor, result }) => {
    if (result.failed[0]) return { state: 'stopped', number: ruleNumber(result.failed[0]) }
    // Whoever breaks the last rule and passes all the same can only do so because it is off.
    const isBack = last !== null && !eligible(donor, { now, rules: [last] }).eligible
    return isBack ? { state: 'back', number: ruleNumber(last) } : { state: 'passes', number: 0 }
  })

/** How many people each rule is the first to stop. A rule that is the first for nobody is left out. */
export const firstStops = (people: readonly Standing[]) =>
  RULES.map(ruleNumber)
    .map((number) => ({ number, people: people.filter((one) => one.state === 'stopped' && one.number === number).length }))
    .filter((rule) => rule.people > 0)

/**
 * Figure 5's caption. `all-on` is also the state at rest. `off` and `on` are for the last switch, while some rules are on and
 * some are off.
 */
export function rulesCaption(on: readonly Rule[], last: Rule | null) {
  if (last === null || on.length === RULES.length) return 'all-on'
  if (on.length === 0) return 'all-off'
  return on.includes(last) ? 'on' : 'off'
}
