// Every word of the interface. One named export per area, so a translation can mirror this file.
// Essay prose lives in the MDX files, and essay titles live in each essay's meta.ts.

const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

export const site = {
  name: 'Canvas',
  description: 'Essays on how everyday systems work, with figures you can scratch, drag and break.',
  pageTitle: (title: string) => `${title} | Canvas`,
  about: 'About',
  theme: { label: 'Theme', system: 'System', paper: 'Paper', blueprint: 'Blueprint' },
  coming: 'Coming',
  readingTime: (minutes: number) => `${minutes} min`,
  /** Takes an ISO date: `2026-12-25` becomes "Updated 25 Dec 2026". */
  updated: (iso: string) => `Updated ${date.format(new Date(iso))}`,
  next: 'Next',
  backToContents: 'Back to contents',
  essayNav: 'More essays',
  draft: 'Draft, awaiting medical review',
  notFound: {
    title: 'Page not found',
    body: 'Nothing lives at this address. It may have moved, or the link may have a typo.',
  },
}

/** What the parts of every figure say. Each figure's download holds all of it, so keep it short. */
export const kit = {
  figure: (n: number) => `Figure ${n}`,
  reset: 'Reset',
  back: 'Back',
  next: 'Next',
  play: 'Play',
  pause: 'Pause',
  steps: 'Steps',
  step: (step: number, count: number) => `Step ${step} of ${count}`,
  and: 'and',
  minus: 'minus',
  /** For a count that opens a sentence. From ten on it is a digit. */
  numbers: ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'],
  /** The printed units are the names on the left. The words are what a screen reader speaks. */
  units: {
    cm: ['centimetre', 'centimetres'],
    m: ['metre', 'metres'],
    km: ['kilometre', 'kilometres'],
    s: ['second', 'seconds'],
    min: ['minute', 'minutes'],
    h: ['hour', 'hours'],
    rupee: ['rupee', 'rupees'],
    paisa: ['paisa', 'paise'],
  } satisfies Record<string, [one: string, many: string]>,
}

/** The example figure in kit/README.md, which is also figure 8 of the kit's demo page. */
export const kitExample = {
  title: 'Fill the jar',
  handle: 'Water line',
  handleAt: (level: number) => `${level} per cent full`,
  readouts: { level: 'Filled' },
  verdict: { full: 'Full to the brim', room: 'Room for more', empty: 'Empty' },
  caption: {
    start: 'The jar is less than half full, and one pull on the water line fills it.',
    room: (left: number) => `The jar takes another ${left}% before it runs over.`,
    full: 'Any more and it runs over.',
  },
  key: ['The brim', 'The water line'],
  description: 'A glass jar seen from the front, open at the top. The water in it stands at 40 per cent of its height.',
}

/** The kit's words for the page around the figures. No figure downloads these. */
export const kitPage = {
  sources: 'Sources',
  /** Takes an ISO date: `2026-12-25` becomes "checked 25 Dec 2026". */
  checked: (iso: string) => `checked ${date.format(new Date(iso))}`,
}

// The words of each essay's figures follow, one section per essay in build order. Add an essay's exports between its
// two lines and nowhere else, so that essays written at the same time never touch the same lines.

// qr-code: begin
const coin = {
  name: 'Coin',
  at: (column: number, row: number) => `Column ${column}, row ${row}`,
  inMargin: 'In the margin',
}

const levels = { label: 'Protection level', L: 'L, least', M: 'M', Q: 'Q', H: 'H, most' }

/** Under the repair strips of figures 1, 5 and 7, after the balloons of the blocks. */
const stripKey = (blocks: number) =>
  blocks === 1
    ? 'The code’s only block, with a box for each byte it can repair, struck off once used'
    : `The code’s ${blocks} blocks, each with a box for every byte it can repair, struck off once used`

/** The opening of the contents page. */
export const qrCodeFigure0 = {
  name: 'A QR code you can scratch with a coin',
  coin,
  readouts: { scans: 'Scans', yes: 'yes', no: 'no', damage: 'Damage' },
  /** Holds both readouts as they are printed, so that neither is read out twice. */
  say: (scans: string, damage: string) => `Scans ${scans}, damage ${damage}`,
  reset: 'Reset the code',
  line: { scans: 'Scratch it. It still scans.', dead: 'That was one scratch too many.' },
  description: (scans: boolean) =>
    `A QR code printed on a sticker, with a zigzag scratched through the middle by a coin. ${scans ? 'It still scans.' : 'It no longer scans.'}`,
}

export const qrCodeFigure1 = {
  title: 'Scratch the code',
  coin,
  levels,
  width: (squares: number) => `${squares} squares`,
  strips: 'Repairs each block can make',
  readouts: {
    squares: 'Squares damaged',
    /** The same at every level, also where the code is a single block, so that the readout keeps its place. */
    repairs: 'Repairs used, worst block',
    of: (part: string, whole: string) => `${part} of ${whole}`,
  },
  verdict: {
    scans: 'Still scans',
    'not-found': 'Cannot be found',
    'format-unreadable': 'Cannot be read',
    'beyond-repair': 'Cannot be read',
    'wrong-message': 'Reads the wrong text',
  },
  caption: {
    scans: (broken: number, total: number) =>
      `The scratches have broken ${broken} of this code’s ${total} bytes, and it can still rebuild every one.`,
    lastRepair: 'It still scans, but at least one block has no repairs left.',
    beyond: (blocks: number, lost: number, limit: number) =>
      blocks === 1
        ? `The scratches have broken ${lost} bytes and this code can repair only ${limit}, so the message can’t be rebuilt.`
        : `The worst block has lost ${lost} bytes and can repair only ${limit}, so the message can’t be rebuilt.`,
    notFound: 'A scratch has crossed a corner marker, and without all three this page’s reader can’t find the code.',
    format: 'The scratches hit both copies of the squares that say how to read this code, so the rest makes no sense.',
    wrong: 'The repair landed on a different text, which almost never happens.',
    level: (level: string, size: number, scans: boolean) =>
      `At level ${level} the code has ${size} squares a side, and ${scans ? 'it survives the same scratches' : 'the same scratches are too much for it'}.`,
  },
  key: stripKey,
  description: (size: number, limit: number, lost: readonly number[], verdict: string) =>
    `A QR code printed on a sticker, ${size} squares a side, with a zigzag scratched through the middle by a coin. ${
      lost.length === 1
        ? `A strip of ${limit} boxes stands for the bytes it can repair, and it has lost ${lost[0]}.`
        : `Each of its ${lost.length} blocks has a strip of ${limit} boxes for the bytes it can repair, and they have lost ${lost.slice(0, -1).join(', ')} and ${lost.at(-1)}.`
    } ${verdict}.`,
}
// qr-code: end

// upi-payment: begin
/** What stands on the party map of figures 1, 3, 4 and 5. Each figure's export holds it as `map`. */
const partyMap = {
  /** Balloons 1 to 6, which keep their numbers all through the essay. */
  parties: {
    you: 'You',
    app: 'Your app and its bank',
    switch: 'The switch',
    yourBank: 'Your bank',
    theirBank: 'Their bank',
    shopApp: 'The shop’s payment bank',
  },
  shop: { narrow: 'Shop', wide: 'The shop' },
  /** On the phone, which has room for two short lines. */
  screen: (shop: string, amount: string) => ({
    ready: 'Scan',
    lookingUp: 'Looking\nup',
    payeeName: shop.replace(' ', '\n'),
    waiting: 'Paying',
    paid: `Paid\n${amount}`,
    failed: 'Failed',
    pending: 'Pending',
    returned: 'Money\nback',
  }),
  /** On the strip under each bank. An amount taken out brings its own minus sign. */
  strip: {
    none: (amount: string) => amount,
    taken: (amount: string) => amount,
    added: (amount: string) => `+${amount}`,
    unknown: () => '?',
  },
  /** The same for a description, with the amount written out and no sign. */
  change: {
    none: () => 'no change',
    taken: (amount: string) => `${amount} less`,
    added: (amount: string) => `${amount} more`,
    unknown: () => 'nobody can say yet',
  },
  /** The lens of figures 3 and 4, which stands on one party: "2, your app and its bank". */
  lens: {
    name: 'Lens',
    at: (number: number, party: string) => `${number}, ${party[0]!.toLowerCase()}${party.slice(1)}`,
  },
  /** What the sender of each hop says. Only a message is in quotes: a scan, a PIN and a screen aren't said to anybody. */
  says: {
    scan: 'You scan the code',
    nameAsk: '“Who is this?”',
    nameAskShop: '“Who is this?”',
    nameReply: '“Here is the name”',
    nameReplyApp: '“Here is the name”',
    pin: 'You type the PIN',
    payRequest: '“Please pay”',
    accountAsk: '“Which account is this?”',
    accountReply: '“This account”',
    debitRequest: '“Take the money out”',
    debitReply: '“Done, it’s out”',
    creditRequest: '“Put the money in”',
    creditReply: '“Done, it’s in”',
    payResult: '“It’s paid”',
    shopNotice: '“It’s paid”',
    shopAck: '“Noted”',
    paidScreen: 'Paid',
    debitCheck: '“Did you take it?”',
    debitCheckReply: '“We’ll look”',
    creditCheck: '“Did you add it?”',
    creditCheckReply: '“We’ll look”',
    creditUndo: '“Then undo it”',
    creditUndoReply: '“Undone”',
    debitReversal: '“Put it back”',
    debitReversalReply: '“It’s back”',
    neverTaken: '“I never took it”',
    payDeclined: '“It failed”',
    shopDeclined: '“It failed”',
    failedScreen: 'Not paid',
    pendingResult: '“It’s pending”',
    shopPending: '“It’s pending”',
    pendingScreen: 'Pending',
    appCheck: '“What happened?”',
    appCheckReply: '“It was paid”',
    lateCredit: '“The shop has it”',
    lateReturn: '“Sending it back”',
    updatedScreen: 'Paid',
    moneyBack: 'Money back',
    refused: '“No”',
    silent: 'No answer',
    unreachable: 'Can’t get through',
    lost: 'Lost on the way',
  },
}

export const upiPaymentFigure1 = {
  title: 'Follow one payment',
  map: partyMap,
  send: 'Send payment',
  steps: (count: number) => `${count} steps`,
  readouts: {
    messages: 'Messages',
    of: (part: number, whole: number) => `${part} of ${whole}`,
    name: 'Real name',
    names: {
      notYet: () => 'none yet',
      noMessage: () => 'none, not a message',
      plain: (message: string) => message,
      typed: (message: string, type: string) => `${message}, type ${type}`,
    },
  },
  verdict: {
    ready: 'Not sent yet',
    lookingUp: 'Looking up the shop',
    payeeName: 'Ready for your PIN',
    yours: 'No money has moved yet',
    taken: 'Taken from your account',
    shops: 'In the shop’s account',
    paid: 'Paid',
  },
  caption: ({ amount, messages, address, shop }: { amount: string; messages: number; address: string; shop: string }) => ({
    start: `One ${amount} payment takes six parties and ${messages} messages, and every request to move the money goes through the switch in the middle.`,
    replaying: 'Playing at an invented speed, because real timings for single steps aren’t published.',
    replayed: `All ${messages} messages went by at an invented speed, with two seconds between the PIN leaving your phone and the shop’s side hearing.`,
    scan: `The camera reads the shop’s address out of the code: ${address}.`,
    nameAsk:
      'Before it asks for your PIN, your app looks up whose address that is, by a route the public rules imply but don’t spell out.',
    nameAskShop: 'As we read the rules, the question ends up with the shop’s payment bank, which keeps the address book.',
    nameReply: `The answer is a name, ${shop}.`,
    nameReplyApp: 'Your phone shows the name that came back, not the one printed in the code.',
    pin: 'You type your PIN, and it’s locked before it leaves the phone.',
    payRequest: `Now your app’s bank asks the switch to pay ${amount}.`,
    accountAsk: 'An address isn’t an account, so the switch asks the shop’s payment bank which account it means.',
    accountReply: 'The shop’s payment bank sends the account number to the switch.',
    debitRequest: `The switch asks your bank to take out ${amount}, and sends the locked PIN along.`,
    debitReply: `Your bank has checked the PIN and taken the money, so your account is ${amount} lower.`,
    creditRequest: `The switch asks their bank to put ${amount} into the shop’s account.`,
    creditReply: 'Their bank has added it, so both accounts have changed before you or the shop has heard a thing.',
    payResult: 'The switch tells your app’s bank that it worked.',
    shopNotice: 'The switch tells the shop’s side too, so now both sides have been told.',
    shopAck: 'The shop’s payment bank says it heard.',
    paidScreen: 'Your phone says paid, although the two banks haven’t settled up with each other yet, which is figure 6.',
  }),
  /** The phone, and the two accounts, as they stand at the step on show. */
  description: (phone: string, yours: string, shops: string) =>
    `Six parties to a payment. On the left are your finger, a phone with your app’s bank behind it and, below them, your bank; on the right, the shop’s payment bank with an address book, a speaker that stands for the shop and, below them, the bank that holds the shop’s account. Lines join the phone and the three banks to the switch in the middle, and none of those four to another. The phone says “${phone}”. Your account: ${yours}. The shop’s account: ${shops}.`,
}
// upi-payment: end

// phone-location: begin
// phone-location: end

// blood-donor: begin
// blood-donor: end

// phone-ring: begin
// phone-ring: end
