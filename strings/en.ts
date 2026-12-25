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

export const qrCodeFigure7 = {
  title: 'Cover it with a logo',
  logo: { name: 'Logo', at: (column: number, row: number) => `Middle at column ${column}, row ${row}` },
  width: 'Logo width',
  levels,
  strips: 'Repairs each block can make',
  readouts: {
    found: 'Found',
    read: 'Read',
    yes: 'yes',
    no: 'no',
    /** The same words as in figure 1, at every level. */
    repairs: 'Repairs used, worst block',
    of: (part: string, whole: string) => `${part} of ${whole}`,
  },
  verdict: {
    scans: 'Still scans',
    'not-found': 'Cannot be found',
    'beyond-repair': 'Cannot be read',
    neither: 'Cannot be found or read',
  },
  bytes: ['byte', 'bytes'],
  caption: {
    spared: (squares: number) => `The logo covers ${squares} squares and doesn’t break a single byte.`,
    scans: (blocks: number, squares: number, broken: string, worst: number, limit: number) =>
      blocks === 1
        ? `The logo covers ${squares} squares and breaks ${broken}, and this code can repair ${limit}.`
        : `The logo covers ${squares} squares, and the block it hit hardest has used ${worst} of its ${limit} repairs.`,
    beyond: (blocks: number, worst: number, limit: number) =>
      blocks === 1
        ? `The logo breaks ${worst} bytes and this code can repair only ${limit}, so the message can’t be rebuilt.`
        : `The worst block has lost ${worst} bytes and can repair only ${limit}, so the message can’t be rebuilt.`,
    lost: (blocks: number, worst: number, limit: number) =>
      `The logo sits on a corner marker, so this page’s reader can’t find the code, though ${
        blocks === 1
          ? `the message could be rebuilt with ${worst} of the code’s ${limit} repairs`
          : `no block needs more than ${worst} of its ${limit} repairs`
      }.`,
    lostSpared:
      'The logo sits on a corner marker, so this page’s reader can’t find the code, though the message is untouched.',
    neither: (markers: number) =>
      `The logo sits on ${markers === 1 ? 'a corner marker' : 'two corner markers'}, and what is left of the message can’t be rebuilt either.`,
    level: (level: string, size: number, answer: string) =>
      `At level ${level} the code has ${size} squares a side, and under the same logo it ${answer}.`,
  },
  /** How the caption after a change of level ends. */
  answer: {
    scans: 'still scans',
    'not-found': 'can’t be found',
    'beyond-repair': 'can’t be read',
    neither: 'can’t be found or read',
  },
  key: stripKey,
  /** Beside a tick, after the line about the strips. */
  marker: 'A corner marker that this page’s reader can find',
  description: (
    size: number,
    logo: { width: string; column: number; row: number },
    markers: number,
    lost: readonly number[],
    limit: number,
    verdict: string,
  ) =>
    `A QR code printed on a sticker, ${size} squares a side, under a square logo ${logo.width} as wide as the code, with its middle at column ${
      logo.column
    }, row ${logo.row}. ${
      markers === 0
        ? 'Each of the three corner markers has a tick beside it.'
        : markers === 1
          ? 'One of the three corner markers has a cross beside it, because it can’t be found.'
          : 'Two of the three corner markers have a cross beside them, because they can’t be found.'
    } ${
      lost.length === 1
        ? `A strip of ${limit} boxes stands for the bytes the code can repair, and it has lost ${lost[0]}.`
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
