// Every word of the interface. One named export per area, so a translation can mirror this file.
// Essay prose lives in the MDX files, and essay titles live in each essay's meta.ts.

const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

export const site = {
  name: 'Canvas',
  /** What a chat prints for the contents page, where the site's name stands beside it. Also on the site's share image. */
  subject: 'How everyday systems work',
  /** The same page in a search result or a browser's tab. The page itself has no headline. */
  title: 'Canvas: how everyday systems work',
  description:
    'Essays with drawings you can take hold of, starting with the QR code. Scratch one until it stops scanning, and see which part gave way.',
  pageTitle: (title: string) => `${title} | Canvas`,
  /** An essay's promise as the sentence that a search result, a chat and the feed print. */
  promise: (promise: string) => `${promise}.`,
  about: 'About',
  aboutPage: {
    title: 'About Canvas',
    description: 'Who made Canvas, how its figures work, and where to find the code.',
  },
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

/**
 * What each share image shows, for somebody who can't see it, by the name of its file in public/share/. An essay's line
 * goes under its own comment, so that essays written at the same time never touch the same lines.
 */
export const shareAlt: Record<string, string> = {
  site: 'The name Canvas beside a QR code that a coin has scratched',
  // qr-code
  'qr-code': 'A QR code on a sticker, with a zigzag scratched through the middle by a yellow coin',
  // upi-payment
  // phone-location
  // blood-donor
  // phone-ring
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
// upi-payment: end

// phone-location: begin
// phone-location: end

// blood-donor: begin
// blood-donor: end

// phone-ring: begin
// phone-ring: end
