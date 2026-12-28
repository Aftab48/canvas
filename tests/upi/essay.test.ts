/**
 * The numbers essay 2 prints, worked out by the library from the exact inputs its figures use. A caption, a readout, a
 * description, an end-to-end test or a sentence may state a number only if it is pinned here. If one of these fails,
 * the words that quote it are wrong too.
 */
import { describe, expect, it } from 'vitest'
import { clock, list, rupees } from '@/kit/format'
import * as qr from '@/lib/qr'
import * as upi from '@/lib/upi'
import { upiPaymentFigure1 } from '@/strings/en'

const { ACTORS, BANKS, FAULTS, HOPS, MAIN_HOPS, SAMPLE_PAYMENT, run, visibility } = upi

const works = run(SAMPLE_PAYMENT)
const FAULT_IDS = Object.keys(FAULTS) as upi.FaultId[]
/** Every way a payment can go in the library, including the endings that figure 5 does not offer. */
const EVERY_RUN = [undefined, ...FAULT_IDS].flatMap((fault) =>
  (fault && FAULTS[fault].branches.length ? FAULTS[fault].branches : [undefined]).flatMap((branch) =>
    [false, true].map((sameShopBank) => run(SAMPLE_PAYMENT, { fault, branch, sameShopBank })),
  ),
)
/** What the account strips print. The plus sign comes from the strings: `rupees` writes only the minus. */
const strip = (paise: number | null) => upiPaymentFigure1.map.strip[upi.changeOf(paise)](rupees(paise ?? 0))
const strips = (now: upi.Snapshot) => [strip(now.yourChangePaise), strip(now.shopChangePaise)]
/** Which of the four things on the map that show a state a step has changed, the one to mark first. */
const changedAt = (result: upi.Run, at: number) => upi.changedBetween(upi.after(result, at - 1), upi.after(result, at))

describe('the party map of figures 1, 3, 4 and 5', () => {
  it('has balloons 1 to 6 in the order of ACTORS', () => {
    expect(ACTORS).toEqual(['you', 'app', 'switch', 'yourBank', 'theirBank', 'shopApp'])
  })

  it('sends every message to or from the switch, in every run there is', () => {
    const messages = EVERY_RUN.flatMap(({ steps }) => steps).filter((step) => step.message)
    expect(messages.filter(({ from, to }) => from !== 'switch' && to !== 'switch')).toEqual([])
  })

  it('needs a line for these five pairs and no other, in every run there is', () => {
    const lines = (steps: readonly upi.Step[]) => new Set(steps.map(({ from, to }) => [from, to].sort().join(' ')))
    const five = new Set(['app you', 'app switch', 'shopApp switch', 'switch yourBank', 'switch theirBank'])
    expect(lines(works.steps)).toEqual(five)
    expect(lines(EVERY_RUN.flatMap(({ steps }) => steps))).toEqual(five)
  })

  it('writes the amount as ₹180, and the strips as ₹0, −₹180 and +₹180', () => {
    expect(rupees(SAMPLE_PAYMENT.amountPaise)).toBe('₹180')
    expect(strips(works.start)).toEqual(['₹0', '₹0'])
    expect(strips(works.end)).toEqual(['\u2212₹180', '+₹180'])
  })

  it('fits the shop name on the phone in two words', () => {
    expect(SAMPLE_PAYMENT.shopName.split(' ')).toEqual(['Meena', 'Stores'])
  })
})

describe('figure 1, Follow one payment', () => {
  const { readouts, verdict } = upiPaymentFigure1
  const caption = upiPaymentFigure1.caption({ amount: '₹180', messages: 14, address: 'a@b', shop: 'Meena Stores' })
  const at = (step: number) => works.steps[step - 1]!
  const messagesBy = (step: number) => upi.messagesBy(works, step - 1)

  it('has 17 steps and 14 messages among six parties, five of whom send or receive one', () => {
    expect([works.steps.length, MAIN_HOPS.length]).toEqual([17, 17])
    expect(MAIN_HOPS.filter((id) => HOPS[id].message)).toHaveLength(14)
    expect(new Set(works.steps.flatMap(({ from, to }) => [from, to]))).toEqual(new Set(ACTORS))
    const inMessages = new Set(works.steps.filter(({ message }) => message).flatMap(({ from, to }) => [from, to]))
    expect(ACTORS.filter((actor) => !inMessages.has(actor))).toEqual(['you'])
  })

  it('counts the messages like this, step by step', () => {
    expect(messagesBy(0)).toBe(0)
    expect(works.steps.map((_, i) => messagesBy(i + 1))).toEqual([0, 1, 2, 3, 4, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 14])
  })

  it('reads "8 of 14" and "ReqPay, type DEBIT" at step 10, "9 of 14" and "RespPay, type DEBIT" at step 11', () => {
    expect([messagesBy(10), at(10).message, at(10).type]).toEqual([8, 'ReqPay', 'DEBIT'])
    expect([messagesBy(11), at(11).message, at(11).type]).toEqual([9, 'RespPay', 'DEBIT'])
  })

  it('has no message, and so no envelope, on steps 1, 6 and 17, which are only you and your phone', () => {
    const silent = works.steps.flatMap(({ message, from, to }, i) => (message ? [] : [[i + 1, ...[from, to].sort()]]))
    expect(silent).toEqual([[1, 'app', 'you'], [6, 'app', 'you'], [17, 'app', 'you']])
  })

  it('changes at most one thing on the map in a step', () => {
    const changes = works.steps.map((_, i) => changedAt(works, i))
    expect(changes.flatMap((keys, i) => (keys.length ? [[i + 1, ...keys]] : []))).toEqual([
      [1, 'appShows'],
      [5, 'appShows'],
      [6, 'appShows'],
      [11, 'yourChangePaise'],
      [13, 'shopChangePaise'],
      [15, 'shopShows'],
      [17, 'appShows'],
    ])
  })

  it('gives these seven verdicts, and one of them for every moment', () => {
    const { ready, lookingUp, payeeName, yours, taken, shops, paid } = verdict
    expect([works.start, ...works.steps].map((now) => verdict[upi.followVerdict(now)])).toEqual([
      ready,
      ...Array<string>(4).fill(lookingUp),
      payeeName,
      ...Array<string>(5).fill(yours),
      ...Array<string>(2).fill(taken),
      ...Array<string>(4).fill(shops),
      paid,
    ])
    expect(new Set(Object.values(verdict)).size).toBe(7)
  })

  it('has a caption for the start, for each step, and for a replay while it runs and when it is over', () => {
    expect([-1, 0, 10, 16].map((step) => upi.followCaption(step, 'no'))).toEqual(['start', 'scan', 'debitReply', 'paidScreen'])
    expect([upi.followCaption(6, 'running'), upi.followCaption(16, 'over')]).toEqual(['replaying', 'replayed'])
    expect(Object.keys(caption)).toEqual(['start', 'replaying', 'replayed', ...MAIN_HOPS])
    expect(works.steps.map(({ id }) => id)).toEqual(MAIN_HOPS)
  })

  it('has a label for what every step says, the hop itself in a payment that works', () => {
    expect(works.steps.map(upi.sayingOf)).toEqual(MAIN_HOPS)
    // And in every other payment, for figure 5.
    for (const { steps } of EVERY_RUN) for (const step of steps) expect(upiPaymentFigure1.map.says[upi.sayingOf(step)]).toBeTruthy()
  })

  it('names the messages like this', () => {
    const name = (step?: upi.Step) => readouts.names[upi.officialName(step)](step?.message ?? '', step?.type ?? '')
    expect([undefined, at(1), at(2), at(10)].map(name)).toEqual(['nothing yet', 'not a message', 'ReqValAdd', 'ReqPay, type DEBIT'])
  })

  it('has changed both accounts at step 13, when neither phone nor shop has heard', () => {
    expect(strips(at(11))).toEqual(['\u2212₹180', '₹0'])
    expect(strips(at(13))).toEqual(['\u2212₹180', '+₹180'])
    expect([at(13).appShows, at(13).shopShows]).toEqual(['waiting', 'waiting'])
    expect(works.steps.findIndex((step) => step.shopShows === 'paid') + 1).toBe(15)
    expect(works.steps.findIndex((step) => step.appShows === 'paid') + 1).toBe(17)
  })

  it('has the look-up on steps 2 to 5, and only a name comes back', () => {
    expect(works.phases.find(({ id }) => id === 'name')).toEqual({ id: 'name', first: 1, last: 4 })
    expect([at(4).carries, at(5).carries]).toEqual([['shopName'], ['shopName']])
  })

  it('locks the PIN before it leaves the phone, and asks your bank with it still locked', () => {
    expect([at(6).id, at(6).pinLockedFor, at(10).id, at(10).pinLockedFor]).toEqual(['pin', 'switch', 'debitRequest', 'yourBank'])
  })

  it('steps back six times from the end to step 11, taken and not yet at the shop', () => {
    const step = at(17 - 6)
    expect([step.id, step.money, ...strips(step)]).toEqual(['debitReply', 'taken', '\u2212₹180', '₹0'])
  })

  it('replays in 4.9 seconds, two of them from the PIN leaving your phone to the shop side hearing', () => {
    expect(works.illustrativeTotalMs).toBe(4900)
    expect(at(15).illustrativeStartMs + at(15).illustrativeMs - at(7).illustrativeStartMs).toBe(2000)
    expect(upi.stepAt(works, 4900)).toEqual({ index: 16, progress: 1 })
  })
})

describe("figure 2, Read the shop's code", () => {
  const LIMITS = upi.CODE_LIMITS
  const mustLink = (fields: Partial<upi.LinkFields> = {}) => {
    const result = upi.toLink({ ...upi.SAMPLE_LINK, ...fields })
    if (!result.ok) throw new Error(JSON.stringify(result.problems))
    return result
  }
  const encode = (link: string) => qr.encode(link, upi.SHOP_CODE)
  /** Characters in the link, and squares a side or null when it does not fit. */
  const measure = (fields: Partial<upi.LinkFields> = {}) => {
    const { link } = mustLink(fields)
    const code = encode(link)
    return [link.length, code.ok ? code.size : null]
  }

  it('starts with a link of 53 characters, 29 squares a side, and no amount', () => {
    const { link, parts, amountFixed } = mustLink()
    expect(link).toBe('upi://pay?pa=meenastores@examplepay&pn=Meena%20Stores')
    expect(measure()).toEqual([53, 29])
    expect(parts.map(({ key }) => key)).toEqual(['pa', 'pn'])
    expect(amountFixed).toBe(false)
  })

  it('grows to 70 characters and 33 squares with 180 typed, and the shop sets the amount', () => {
    const { link, amountFixed } = mustLink({ am: '180' })
    expect(link).toBe('upi://pay?pa=meenastores@examplepay&pn=Meena%20Stores&am=180.00&cu=INR')
    expect(measure({ am: '180' })).toEqual([70, 33])
    expect(amountFixed).toBe(true)
    // Already at the first digit, for a test that types key by key.
    expect(measure({ am: '1' })).toEqual([68, 33])
  })

  it('has both default codes read back as the link', () => {
    for (const { link } of [mustLink(), mustLink({ am: '180' })]) {
      const code = encode(link)
      expect(code.ok && qr.decode(code.modules)).toMatchObject({ ok: true, text: link })
    }
  })

  it('holds 53, 78, 106 and 134 characters at 29, 33, 37 and 41 squares', () => {
    const rows = ([3, 4, 5, 6] as const).map((version) => [qr.versionInfo(version, 'L').capacity, 17 + 4 * version])
    expect(rows).toEqual([[53, 29], [78, 33], [106, 37], [134, 41]])
    expect(rows.map(([length]) => encode('x'.repeat(length!))).map((code) => code.ok && code.size)).toEqual([29, 33, 37, 41])
    expect(encode('x'.repeat(135)).ok).toBe(false)
  })

  it('keeps full fields within 104 characters only when the name has no space: each space adds two', () => {
    const full = { pa: `${'a'.repeat(33)}@bcdef`.padEnd(LIMITS.pa, 'g'), am: '9'.repeat(LIMITS.am) }
    const name = (spaces: number) => 'a'.repeat(LIMITS.pn - 2 * spaces) + ' a'.repeat(spaces)
    expect([full.pa.length, name(3).length]).toEqual([40, 24])
    expect([0, 1, 3, 11].map((spaces) => measure({ ...full, pn: name(spaces) }))).toEqual([
      [104, 37],
      [106, 37],
      [110, 41],
      [126, 41],
    ])
    // The part with the longest address, with its "&". The drawing cuts a part by its width and not by this count.
    expect(`pa=${full.pa}&`).toHaveLength(44)
  })

  it("takes nine characters for a Hindi letter or vowel sign, so ten fit and the shop's own name in Hindi does not", () => {
    expect(measure({ pn: 'म' })[0]! - measure({ pn: 'm' })[0]!).toBe(8)
    expect([measure({ pn: 'म'.repeat(10) }), measure({ pn: 'म'.repeat(11) })]).toEqual([[129, 41], [138, null]])
    expect([measure({ pn: 'म'.repeat(8), am: '180' }), measure({ pn: 'म'.repeat(9), am: '180' })]).toEqual([[128, 41], [137, null]])
    expect(measure({ pn: 'मीना स्टोर्स' })).toEqual([141, null])
  })

  it('never says "too long" within the field limits, nor any reason without a sentence', () => {
    // Every text of up to four of these characters, in each of the three fields.
    const letters = ['1', '0', '.', '-', ' ', ',', 'a', '@', 'म', '\ud83c']
    const texts = ['']
    for (let from = 0, length = 0; length < 4; length++) {
      const to = texts.length
      for (; from < to; from++) for (const letter of letters) texts.push(texts[from]! + letter)
    }
    expect(texts).toHaveLength(11111)
    const reasons = (field: 'pa' | 'pn' | 'am') => {
      const found = new Set<string>()
      for (const text of texts) {
        const result = upi.toLink({ ...upi.SAMPLE_LINK, [field]: text })
        if (!result.ok) for (const problem of result.problems) found.add(problem.reason)
      }
      return [...found].sort()
    }
    expect(reasons('pa')).toEqual(['badAddress', 'badText', 'missing'])
    expect(reasons('pn')).toEqual(['badText', 'missing'])
    expect(reasons('am')).toEqual(['notANumber', 'notPositive', 'tooManyDecimals'])
    // Length alone cannot break a field either.
    expect(LIMITS.pa).toBeLessThan(upi.LINK_LIMITS.pa)
    expect(LIMITS.pn).toBeLessThan(upi.LINK_LIMITS.pn)
    expect(mustLink({ am: '9'.repeat(LIMITS.am) }).amountFixed).toBe(true)
  })

  it('refuses 1,000 for its comma, after passing through a good 1 when typed key by key', () => {
    expect(upi.toLink({ ...upi.SAMPLE_LINK, am: '1,000' })).toEqual({ ok: false, problems: [{ field: 'am', reason: 'notANumber' }] })
    expect(mustLink({ am: '1' }).link).toContain('am=1.00')
    expect(upi.toLink({ ...upi.SAMPLE_LINK, am: '1,' }).ok).toBe(false)
  })

  it('lists problems in link order: address, name, amount', () => {
    const result = upi.toLink({ pa: '', pn: '', am: 'x' })
    expect(!result.ok && result.problems.map(({ field }) => field)).toEqual(['pa', 'pn', 'am'])
  })

  it('can print the amount of the link through rupees() without losing a paisa, for every amount up to ₹999.99', () => {
    for (let paise = 1; paise < 100_000; paise++) {
      if (rupees(Number(upi.toRupees(paise).replace('.', ''))) !== rupees(paise)) throw new Error(String(paise))
    }
    // And for the longest that the field takes.
    const printed = ['180', '180.5', '0.29', '999999.99', '9'.repeat(LIMITS.am)].map((am) => {
      const amount = mustLink({ am }).parts.find(({ key }) => key === 'am')!
      return rupees(Number(amount.value.replace('.', '')))
    })
    expect(printed).toEqual(['₹180', '₹180.50', '₹0.29', '₹9,99,999.99', '₹99,99,99,999'])
  })
})

describe('figure 3, Look up the address', () => {
  const looks = ACTORS.map((actor) => upi.lookUp(SAMPLE_PAYMENT, actor))

  it('shows these cards', () => {
    const [address, name, account] = ['meenastores@examplepay', 'Meena Stores', '000000004271']
    expect(looks[0]!.rows.map(({ field }) => field)).toEqual(['shopAddress', 'shopName', 'shopAccount'])
    expect(looks.map(({ rows }) => rows.map(({ access, text }) => (access === 'reads' ? text : access)))).toEqual([
      [address, name, 'no'],
      [address, name, 'unconfirmed'],
      [address, name, account],
      ['unconfirmed', 'unconfirmed', 'unconfirmed'],
      ['unconfirmed', name, account],
      [address, name, account],
    ])
  })

  it('says no once, to you about the account number, of which an app may show the last four digits', () => {
    const cells = ACTORS.flatMap((actor, i) => looks[i]!.rows.map((row) => ({ actor, ...row, note: visibility(actor)[row.field].note })))
    expect(cells.filter(({ access }) => access === 'no')).toMatchObject([
      { actor: 'you', field: 'shopAccount', note: 'appShowsLastFour' },
    ])
    expect(new Set(cells.map(({ access }) => access))).toEqual(new Set(['reads', 'unconfirmed', 'no']))
    expect(cells.filter(({ note }) => note === 'inferred')).toMatchObject([{ actor: 'theirBank', field: 'shopName' }])
  })

  it('draws the route of the hop that told each party', () => {
    const routes = looks.map(({ toldBy }) => toldBy && [toldBy.from, toldBy.to])
    expect(routes).toEqual([['switch', 'app'], ['you', 'app'], ['shopApp', 'switch'], null, ['switch', 'theirBank'], null])
    // One scan brings your app both the address and the name.
    expect([visibility('app').shopAddress.since, visibility('app').shopName.since]).toEqual(['scan', 'scan'])
  })

  it('has the name on the phone, and no money gone, when the look-up is over', () => {
    expect(works.steps.find(({ id }) => id === 'nameReplyApp')).toMatchObject({ appShows: 'payeeName', shopShows: 'waiting', money: 'yours' })
  })
})

describe('figure 4, Carry the PIN', () => {
  const balloon = (actor: upi.Actor) => ACTORS.indexOf(actor) + 1
  const shown = (pin: string) => ACTORS.map((actor) => upi.reveal(SAMPLE_PAYMENT, 'pin', visibility(actor).pin, pin))

  it('stamps the first padlock 3 and the second 4', () => {
    expect([balloon(HOPS.payRequest.pinLockedFor!), balloon(HOPS.debitRequest.pinLockedFor!)]).toEqual([3, 4])
  })

  it('carries the PIN over three lines and no more', () => {
    const route = upi.pinHops().map((id) => [HOPS[id].from, HOPS[id].to])
    expect(route).toEqual([['you', 'app'], ['app', 'switch'], ['switch', 'yourBank']])
    // The first is your finger on the phone. The other two are messages, and each has its padlock on the drawing.
    expect(upi.pinHops().filter((id) => HOPS[id].message)).toEqual(['payRequest', 'debitRequest'])
  })

  it('shows 4926 to you, the switch and your bank, and 135790 to the same three', () => {
    expect(upi.SAMPLE_PIN).toBe('4926')
    expect(shown(upi.SAMPLE_PIN)).toEqual(['4926', null, '4926', '4926', null, null])
    expect(shown('135790')).toEqual(['135790', null, '135790', '135790', null, null])
    expect([upi.SAMPLE_PIN, '135790'].map(upi.pinProblem)).toEqual([null, null])
  })

  it('has a note or an access that picks the card sentence of each party, and the party it names', () => {
    expect(ACTORS.map(upi.pinCard)).toEqual(['typedIt', 'sealed', 'opensAndRelocks', 'opensAndChecks', 'no', 'no'])
    expect(ACTORS.map(upi.pinLockedAfter)).toEqual(['switch', 'switch', 'yourBank', null, null, null])
  })

  it('takes four or six digits and says why not otherwise', () => {
    const digits = Array.from({ length: 7 }, (_, length) => '1'.repeat(length))
    expect(digits.map(upi.pinProblem)).toEqual(['empty', 'length', 'length', 'length', null, 'length', null])
    expect(upi.pinProblem('49a')).toBe('notDigits')
  })
})

describe('figure 5, Break a hop', () => {
  const STOPS = MAIN_HOPS.filter((id) => upi.faultAt(id, 'fail') || upi.faultAt(id, 'stall'))
  /** What the figure works out: the steps that one press plays, and the state in which it stops. */
  const send = (fault: upi.FaultId, later: upi.LateEnding | null = null) => {
    const played = upi.brokenPayment(SAMPLE_PAYMENT, fault, later)
    const after = played.result.steps.findIndex(({ afterwards }) => afterwards)
    const start = played.result.steps.findIndex(({ id }) => id === 'payRequest')
    return { ...played, start, after, now: played.result.steps[played.last]!, verdict: upi.breakVerdict('done', played.result, later) }
  }
  const pending = send('creditUnanswered')
  /** Every payment the reader can send, the pending one with each of its two endings. */
  const OFFERED = [...FAULT_IDS.map((fault) => send(fault)), send('creditUnanswered', 'creditedLate'), send('creditUnanswered', 'returnedLate')]

  it('has five stops, and only one kind of fault on the third and the fifth', () => {
    expect(STOPS.map((id) => [id, upi.faultAt(id, 'fail'), upi.faultAt(id, 'stall')])).toEqual([
      ['accountReply', 'addressRefused', 'addressUnanswered'],
      ['debitReply', 'debitDeclined', 'debitUnanswered'],
      ['creditRequest', 'bankUnreachable', null],
      ['creditReply', 'creditDeclined', 'creditUnanswered'],
      ['payResult', null, 'noticeLost'],
    ])
    expect(upi.BREAKS).toEqual(STOPS)
  })

  it('starts at step 20 of 22, pending: ₹180 out of your account and nobody can say where it is', () => {
    expect([pending.last + 1, pending.result.steps.length, pending.start, pending.after]).toEqual([20, 22, 6, 20])
    expect(pending.now).toMatchObject({ id: 'pendingScreen', appShows: 'pending', shopShows: 'pending', money: 'taken' })
    expect(strips(pending.now)).toEqual(['\u2212₹180', '?'])
    expect(pending.result.pendingAt! + 1).toBe(17)
  })

  it('waits these seconds after each fault, by the hop that is waited for', () => {
    const said = FAULT_IDS.map((fault) => {
      const { result, last } = send(fault)
      const { waits, none } = upi.waitsBy(result, last)
      return [fault, ...waits.map(({ id, limit, seconds }) => `${id} ${limit} ${seconds}`), ...(none ? [`none: ${none}`] : [])]
    })
    expect(said).toEqual([
      ['addressRefused', 'none: refused'],
      ['addressUnanswered', 'none: silent'],
      ['debitDeclined', 'none: refused'],
      ['debitUnanswered', 'debitReply atMost 15', 'debitCheckReply atMost 10'],
      ['bankUnreachable', 'none: unreachable'],
      ['creditDeclined', 'none: refused'],
      ['creditUnanswered', 'creditReply atMost 15', 'creditCheckReply atMost 10', 'creditUndoReply atMost 10'],
      ['noticeLost', 'payResult atLeast 60'],
    ])
  })

  it('checks once and asks once for an undo before the payment is pending', () => {
    const ids = pending.result.steps.slice(0, pending.last + 1).map(({ id }) => id)
    expect(ids.filter((id) => id === 'creditCheck' || id === 'creditUndo')).toEqual(['creditCheck', 'creditUndo'])
    expect(ids).not.toContain('debitReversal')
  })

  it('ends like this, with these strips', () => {
    expect(OFFERED.map(({ result, verdict, now }) => [
      result.fault,
      verdict,
      ...strips(now),
      now.appShows,
      now.shopShows,
    ])).toEqual([
      ['addressRefused', 'failed', '₹0', '₹0', 'failed', 'waiting'],
      ['addressUnanswered', 'failed', '₹0', '₹0', 'failed', 'waiting'],
      ['debitDeclined', 'failed', '₹0', '₹0', 'failed', 'failed'],
      ['debitUnanswered', 'failed', '₹0', '₹0', 'failed', 'failed'],
      ['bankUnreachable', 'returned', '₹0', '₹0', 'failed', 'failed'],
      ['creditDeclined', 'returned', '₹0', '₹0', 'failed', 'failed'],
      ['creditUnanswered', 'pending', '\u2212₹180', '?', 'pending', 'pending'],
      ['noticeLost', 'confirmedLate', '\u2212₹180', '+₹180', 'paid', 'paid'],
      ['creditUnanswered', 'creditedLate', '\u2212₹180', '+₹180', 'paid', 'paid'],
      ['creditUnanswered', 'returnedLate', '₹0', '₹0', 'returned', 'failed'],
    ])
  })

  it('takes nothing on a no before the debit, and gives it back in the same exchange on a no after it', () => {
    const taken = ({ result }: ReturnType<typeof send>) => result.steps.some(({ money }) => money === 'taken')
    const refusals = FAULT_IDS.filter((fault) => FAULTS[fault].kind === 'fail').map((fault) => send(fault))
    expect(refusals.map((sent) => [sent.result.fault, taken(sent), sent.result.end.money, sent.after])).toEqual([
      ['addressRefused', false, 'yours', -1],
      ['debitDeclined', false, 'yours', -1],
      ['bankUnreachable', true, 'returned', -1],
      ['creditDeclined', true, 'returned', -1],
    ])
  })

  it('never asks the banks that the captions say were not asked', () => {
    const asked = (fault: upi.FaultId, hop: upi.HopId) => send(fault).result.steps.some(({ id }) => id === hop)
    expect([asked('addressRefused', 'debitRequest'), asked('addressUnanswered', 'debitRequest')]).toEqual([false, false])
    expect([asked('debitDeclined', 'creditRequest'), asked('debitUnanswered', 'creditRequest')]).toEqual([false, false])
  })

  it('undoes a debit your silent bank never made: code ND, after one check', () => {
    const { steps } = send('debitUnanswered').result
    expect(steps.filter(({ code }) => code).map(({ id, code }) => [id, code])).toEqual([['debitReversalReply', 'ND']])
    expect(steps.filter(({ id }) => id === 'debitCheck')).toHaveLength(1)
  })

  it('tells the shop, not your app, when the news is lost', () => {
    const { steps } = send('noticeLost').result
    expect(steps.find(({ id }) => id === 'payResult')).toMatchObject({ outcome: 'silent', shopShows: 'paid', appShows: 'waiting' })
  })

  it('has the break refused or silent as the map draws it', () => {
    expect(FAULT_IDS.map((fault) => send(fault).result.steps.find(({ id }) => id === FAULTS[fault].hop)!.outcome)).toEqual([
      'refused', // addressRefused
      'silent', // addressUnanswered
      'refused', // debitDeclined
      'silent', // debitUnanswered
      'silent', // bankUnreachable, although the reader chose "Fails at once"
      'refused', // creditDeclined
      'silent', // creditUnanswered
      'silent', // noticeLost
    ])
  })

  it('shows the same 20 steps before either ending, and 2 or 4 after', () => {
    const [credited, returned] = [send('creditUnanswered', 'creditedLate'), send('creditUnanswered', 'returnedLate')]
    expect(credited.result.steps.slice(0, 20)).toEqual(returned.result.steps.slice(0, 20))
    expect([credited, returned].map(({ result }) => result.steps.length - 20)).toEqual([2, 4])
  })

  it('replays the default in 3.3 seconds and the endings in 0.5 and 1.1', () => {
    expect(pending.lengthMs).toBe(3300)
    expect(send('creditUnanswered', 'creditedLate').lengthMs).toBe(500)
    expect(send('creditUnanswered', 'returnedLate').lengthMs).toBe(1100)
  })

  it('is already in the late credit when stepAt is asked for the very end of the pending replay', () => {
    // So the figure must stop on `last` and not on what stepAt says there.
    const { result, startMs, lengthMs } = pending
    expect(upi.stepAt(result, startMs + lengthMs - 1).index).toBe(19)
    expect(upi.stepAt(result, startMs + lengthMs)).toEqual({ index: 20, progress: 0 })
  })

  it('shows the shop you are about to pay and two untouched strips while a break is set, and "Paying" once it is sent', () => {
    for (const { result, start } of OFFERED) {
      const [set, sent] = [result.steps[start - 2]!, result.steps[start - 1]!]
      expect([set.id, set.appShows, ...strips(set)]).toEqual(['nameReplyApp', 'payeeName', '₹0', '₹0'])
      expect([sent.id, sent.appShows, ...strips(sent)]).toEqual(['pin', 'waiting', '₹0', '₹0'])
    }
  })

  it('never reaches the plain labels of three answers, nor the two endings without a verdict', () => {
    const silentOnly = OFFERED.flatMap(({ result }) => result.steps).filter(({ id }) =>
      ['debitCheckReply', 'creditCheckReply', 'creditUndoReply'].includes(id),
    )
    expect(new Set(silentOnly.map(({ outcome }) => outcome))).toEqual(new Set(['silent']))
    const endings = OFFERED.map(({ result }) => result.ending)
    expect(endings.includes('paid') || endings.includes('notSent')).toBe(false)
  })

  it('changes a strip and the speaker at once only when a late record comes in', () => {
    const doubles = OFFERED.flatMap(({ result }) =>
      result.steps.flatMap((step, i) => {
        const keys = changedAt(result, i)
        return keys.length > 1 ? [`${step.id}: ${keys.join(', ')}`] : []
      }),
    )
    expect([...new Set(doubles)].sort()).toEqual(['lateCredit: shopChangePaise, shopShows', 'lateReturn: shopChangePaise, shopShows'])
  })

  it('is two presses of Left from their bank to your bank, where no money moves whichever way your bank breaks', () => {
    const stop = upi.BREAKS.indexOf('creditReply')
    // The request between them can only fail. That is no choice of the reader's, so the next hop is silent again.
    expect(upi.BREAKS.slice(stop - 2, stop)).toEqual(['debitReply', 'creditRequest'])
    expect(upi.breakAt('creditRequest', 'stall')).toEqual({ fault: 'bankUnreachable', kind: 'fail' })
    const there = (['stall', 'fail'] as const).map((kind) => upi.breakAt('debitReply', kind).fault)
    expect(there.map((fault) => [fault, send(fault).verdict])).toEqual([['debitUnanswered', 'failed'], ['debitDeclined', 'failed']])
  })

  it('leaves out one ending of a silent debit and four of a silent credit', () => {
    expect([FAULTS.debitUnanswered.branches.length - 1, FAULTS.creditUnanswered.branches.length - 2]).toEqual([1, 4])
  })

  it('must be put right within 5 days, at ₹100 a day after that', () => {
    expect([upi.REVERSAL_DAYS_SHOP, upi.LATE_FEE_RUPEES_PER_DAY]).toEqual([5, 100])
  })
})

describe('figure 6, Settle up', () => {
  const DAY = upi.dayOfPayments()
  const sentBy = (passed: number) => upi.sentBy(DAY, passed)
  const whole = sentBy(upi.DAY_LENGTH)
  /** Every place the clock can stand, whether the reader drags it or a day of payments goes by. */
  const STOPS = Array.from({ length: upi.DAY_LENGTH / upi.DAY_STEP + 1 }, (_, i) => i * upi.DAY_STEP)
  const timeAt = (passed: number) => clock(upi.DAY_OPENS + passed)

  it('has these four rows for the whole day', () => {
    for (const passed of STOPS) expect(sentBy(passed).banks.map(({ bank }) => bank)).toEqual(BANKS)
    const rows = whole.banks.map((bank) => [
      bank.bank,
      rupees(bank.sentPaise),
      rupees(bank.receivedPaise),
      `${upi.dueOf(bank)} ${rupees(Math.abs(bank.netPaise))}`,
    ])
    expect(rows).toEqual([
      ['monsoon', '₹43,164', '₹15,643', 'pays ₹27,521'],
      ['lantern', '₹26,270', '₹14,347', 'pays ₹11,923'],
      ['peepal', '₹22,672', '₹30,865', 'gets ₹8,193'],
      ['jackfruit', '₹14,327', '₹45,578', 'gets ₹31,251'],
    ])
  })

  it('brings ₹1,06,433 in 200 payments down to ₹39,444, so 63% cancels and 37 paise in the rupee moves', () => {
    expect([whole.counted, rupees(whole.grossPaise), rupees(whole.movedPaise)]).toEqual([200, '₹1,06,433', '₹39,444'])
    expect(Math.round(upi.cancelled(whole) * 100)).toBe(63)
    expect(upi.cancelled(sentBy(0))).toBe(0)
    expect(Math.round((whole.movedPaise / whole.grossPaise) * 100)).toBe(37)
    expect([whole.declined, whole.invalid]).toEqual([0, 0])
  })

  it('is spoken the same way', () => {
    expect([rupees(whole.movedPaise, true), rupees(4316400, true)]).toEqual(['39,444 rupees', '43,164 rupees'])
  })

  it('has sent 169 payments by 18:30, and settling then would move ₹29,628', () => {
    expect(timeAt(1290)).toBe('18:30')
    const then = sentBy(1290)
    expect([then.counted, rupees(then.grossPaise), rupees(then.movedPaise)]).toEqual([169, '₹89,169', '₹29,628'])
  })

  it('has sent nothing at the start, 3 payments at the first stop of the handle and 200 only at the last', () => {
    const counts = STOPS.map((minute) => sentBy(minute).counted)
    expect(counts.slice(0, 2)).toEqual([0, 3])
    expect(counts.slice(-2)).toEqual([199, 200])
    // So no caption ever has a single payment in it.
    expect(counts.filter((count) => count === 1 || count === 2)).toEqual([])
  })

  it('has one, two or three payers at the stops of the handle, two of them for the whole day', () => {
    const counts = [0, 0, 0, 0, 0]
    for (const minute of STOPS) counts[upi.payersOf(sentBy(minute)).length]!++
    expect(counts).toEqual([1, 5, 60, 79, 0])
    expect(upi.payersOf(whole).map(({ bank }) => bank)).toEqual(['monsoon', 'lantern'])
    expect(list(['x', 'y', 'z'])).toBe('x, y and z')
  })

  it('has a bank with nothing to pay at one stop: Monsoon at 21:10, before its first payment', () => {
    const even = STOPS.slice(1).flatMap((minute) =>
      sentBy(minute).banks.filter((bank) => upi.dueOf(bank) === 'even').map(({ bank, sentPaise, receivedPaise }) => [timeAt(minute), bank, sentPaise, receivedPaise]),
    )
    expect(even).toEqual([['21:10', 'monsoon', 0, 0]])
  })

  it('always moves something, and never more than was sent, once a payment has gone out', () => {
    for (let minute = 2; minute <= 1440; minute++) {
      const { movedPaise, grossPaise } = sentBy(minute)
      expect(movedPaise > 0 && movedPaise <= grossPaise).toBe(true)
    }
  })

  it('has every payment leave one bank owing another, in the order of the scale', () => {
    expect(DAY.every(({ from, to }) => from !== to)).toBe(true)
    const places = DAY.map(({ minute }) => upi.sinceOpening(minute))
    expect(places).toEqual([...places].sort((a, b) => a - b))
    // So the payments that have gone out are the first ones of the day, which is how the figure draws them.
    for (const passed of STOPS) expect(places.filter((place) => place < passed)).toEqual(places.slice(0, sentBy(passed).counted))
  })

  it('leaves each bank at most one bar when it settles, as long as what the bank pays or gets', () => {
    for (const passed of STOPS)
      for (const bank of sentBy(passed).banks) {
        expect(upi.barsOf(bank, false)).toEqual({ sent: bank.sentPaise, received: bank.receivedPaise })
        expect(upi.barsOf(bank, true)).toEqual({ sent: Math.max(0, -bank.netPaise), received: Math.max(0, bank.netPaise) })
      }
  })

  it('picks the caption, the verdict and the words of the handle for every state there is', () => {
    const said = (passed: number, state: upi.DayState) => {
      const sent = sentBy(passed)
      return [upi.settleCaption(sent, DAY.length, state), upi.settleVerdict(sent, state), upi.dayPlace(passed)].join(' ')
    }
    const between = STOPS.slice(1, -1)
    expect([said(0, 'sent'), said(0, 'sending')]).toEqual(['empty empty start', 'sending empty start'])
    expect([said(1440, 'sent'), said(1440, 'settled')]).toEqual(['day owed end', 'settled settled end'])
    expect(new Set(between.map((passed) => said(passed, 'sent')))).toEqual(new Set(['soFar owed during']))
    expect(new Set(between.map((passed) => said(passed, 'settled')))).toEqual(new Set(['settledSoFar settled during']))
    expect(new Set([...between, 1440].map((passed) => said(passed, 'sending').slice(0, 12)))).toEqual(new Set(['sending owed']))
  })

  it('starts at 21:00, when the first of the ten rounds opens', () => {
    expect([timeAt(0), timeAt(720), timeAt(1440)]).toEqual(['21:00', '09:00', '21:00'])
    expect(upi.SETTLEMENT_CYCLES).toHaveLength(10)
    expect(upi.SETTLEMENT_CYCLES[0]).toEqual({ id: 1, fromHour: 21, toHour: 24 })
  })

  it("draws every bar to Jackfruit Bank's ₹45,578, the longest at any time of the day", () => {
    const longest = STOPS.map((minute) => Math.max(...sentBy(minute).banks.flatMap((bank) => [bank.sentPaise, bank.receivedPaise])))
    expect(rupees(Math.max(...longest))).toBe('₹45,578')
    expect(longest).toEqual([...longest].sort((a, b) => a - b))
  })

  it('has payments from ₹10 to ₹3,939, on 184 different minutes', () => {
    const amounts = DAY.map(({ paise }) => paise)
    expect([rupees(Math.min(...amounts)), rupees(Math.max(...amounts))]).toEqual(['₹10', '₹3,939'])
    expect(amounts.filter((paise) => paise === 1000)).toHaveLength(4)
    expect(new Set(DAY.map(({ minute }) => minute)).size).toBe(184)
  })

  it('marks the close of the ten rounds here, the last at the right end', () => {
    expect(upi.SETTLEMENT_CYCLES.map(upi.closeOf)).toEqual([180, 480, 600, 720, 840, 960, 1080, 1200, 1320, 1440])
    expect(upi.SETTLEMENT_CYCLES.map((cycle) => timeAt(upi.closeOf(cycle))).slice(0, 2)).toEqual(['00:00', '05:00'])
  })

  it('has six payments in the quiet hours from midnight to 05:00', () => {
    expect(DAY.filter(({ cycle }) => cycle === 2)).toHaveLength(6)
  })
})

describe('the prose', () => {
  it('has eight of the ten rounds last two hours, and puts 10:15 in the one that closes at 11:00', () => {
    const hours = upi.SETTLEMENT_CYCLES.map(({ fromHour, toHour }) => toHour - fromHour)
    expect([hours.length, hours.filter((length) => length === 2).length]).toEqual([10, 8])
    expect(upi.SETTLEMENT_CYCLES.find(({ fromHour, toHour }) => fromHour <= 10.25 && 10.25 < toHour)?.toHour).toBe(11)
  })

  it('quotes the waits as 15 and 10 seconds', () => {
    expect([upi.DEBIT_TIMEOUT_S, upi.CREDIT_TIMEOUT_S, upi.CHECK_TIMEOUT_S, upi.REVERSAL_TIMEOUT_S]).toEqual([15, 15, 10, 10])
  })

  it('works out the averages of November 2026 from the two published totals', () => {
    // UPI Product Statistics, NPCI, row November 2026: 24,715.00 million payments, 31,12,916.56 crore rupees.
    const [payments, crore] = [24_715e6, 3_112_916.56]
    const perSecond = payments / (30 * 86_400)
    expect((crore / 1e5).toFixed(2)).toBe('31.13')
    expect(Math.round(payments / 30 / 1e6)).toBe(824)
    expect(Math.round(perSecond / 100) * 100).toBe(9500)
    expect(Math.round((2 * perSecond) / 1000) * 1000).toBe(19_000)
    const average = Math.round((crore * 1e7) / payments / 10) * 10
    expect([average, average / (SAMPLE_PAYMENT.amountPaise / 100)]).toEqual([1260, 7])
  })
})
