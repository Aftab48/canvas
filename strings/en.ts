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
  'upi-payment':
    'A phone, three banks and a shop’s speaker round a switch, with a yellow envelope on its way there from your bank, which has taken out ₹180',
  // phone-location
  'phone-location': 'A phone with four satellites round it and a dot inside a small oval on its screen',
  // blood-donor
  'blood-donor': 'A map with a circle round a hospital in a city, and three people picked out in yellow among hundreds of dots',
  // phone-ring
  'phone-ring': 'A ringing phone, and beside it the same call on three small phones: on the whole screen, as a banner and as one line in a list',
  // train-ticket
  'train-ticket': 'A berth on a train, sold in three stretches: your ticket in yellow from the first station to the third, then Tara’s and Kavya’s',
  // lift
  lift: 'A building with one lift, and beside it two lines of the lift’s floor against time: one goes past you and one stops, and both end on the seventh floor after 57 seconds',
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
export const qrCodeFigure2 = {
  title: 'Find the parts',
  parts: {
    corners: 'Corner markers',
    timing: 'Timing lines',
    alignment: 'Alignment marker',
    format: 'Format strip',
    message: 'Message',
    check: 'Check bytes',
    spare: 'Spare squares',
  },
  readouts: {
    on: 'Squares switched on',
    share: 'Share of the code',
    of: (part: string, whole: string) => `${part} of ${whole}`,
  },
  caption: {
    start: (squares: number, total: number) =>
      `The message fills only ${squares} of the ${total} squares, and most of the rest is there so that a reader can find the code and repair it.`,
    /** Each takes the number of squares in that part. */
    on: {
      corners: (squares: number) =>
        `The three corner markers spend ${squares} squares on showing where the code is and which way up it sits.`,
      timing: (squares: number) =>
        `The two timing lines alternate dark and light over ${squares} squares, so a reader can tell where the rows and columns fall.`,
      alignment: (squares: number) =>
        `The alignment marker takes ${squares} squares to keep a reader in step when the picture is slightly distorted.`,
      format: () => 'The format strip, printed twice, says which protection level this is and how the rest was drawn.',
      message: (squares: number) => `The message takes ${squares} squares for this page’s address, a short header and some padding.`,
      check: (squares: number) =>
        `The check bytes take ${squares} squares, all worked out from the message so that a reader can repair damage.`,
    },
    off: (part: string, squares: number) => `Switching off the ${part} empties ${squares} squares.`,
    all: 'That is every part, and the seven squares at the left edge are spares that belong to none of them.',
    none: 'Only the seven spare squares are left, and they belong to no part.',
  },
  key: {
    corners: 'Corner markers: where the code is, and which way up',
    timing: 'Timing lines: where the rows and columns fall',
    alignment: 'Alignment marker: keeps a reader in step if the picture is slightly distorted',
    format: 'Format strip: protection level, and how the rest was drawn',
    message: 'Message: this page’s address, a short header and padding',
    check: 'Check bytes, hatched when on: extra bytes for repairs',
    spare: 'Seven spare squares, which belong to no part',
  },
  /** `on` and `off` are lists of parts, such as "corner markers, timing lines and message", or empty. */
  description: (size: number, on: string, off: string) =>
    `A QR code on a sticker, ${size} squares a side, taken apart into six parts. The corner markers fill three of its corners, the message lies on the right and the check bytes on the left. ${
      on && `Switched on and printed: ${on}. `
    }${off && `Switched off and left empty: ${off}. `}Seven spare squares sit at the left edge.`,
}
/** A character in a sentence: a letter or a digit as it is, a sign in quotes, and a space by name. */
const named = (character: string, space: string) =>
  character === ' ' ? space : /[a-z\d]/i.test(character) ? character : `“${character}”`

export const qrCodeFigure3 = {
  title: 'Spell it in squares',
  start: 'Chai at 4 pm',
  field: {
    label: 'Your text',
    hint: 'Up to 17 plain letters, digits and signs, one byte each',
    dropped: 'This figure only takes plain letters, digits and signs, so the rest was left out.',
  },
  /** On the drawing. */
  text: 'Your text',
  byte: (character: string, value: number) => `${named(character, 'Space')} is byte ${value}`,
  order: 'Bits 1 to 8, laid from the bottom right',
  readouts: {
    characters: 'Characters',
    laid: 'Squares laid',
    of: (part: string, whole: string) => `${part} of ${whole}`,
  },
  verdict: {
    /** At every step before the last, when a reader can make nothing of the squares yet. */
    unfinished: 'Cannot be read yet',
    reads: (text: string) => (text ? `Reads back as “${text}”` : 'Reads back as an empty message'),
  },
  caption: {
    first: (character: string, value: number) =>
      `${named(character, 'A space')} is byte ${value}, which is eight bits, and each bit becomes one square: dark for 1, light for 0.`,
    empty: 'There is no first letter yet, so the eight squares above the header stay empty.',
    letters: (characters: number, squares: number) =>
      `Your ${characters} characters fill ${squares} squares, laid two wide from the bottom right, up one column and down the next.`,
    one: 'Your one character fills 8 squares, straight after the header.',
    none: 'There is no text yet, so the header stands alone.',
    padding: (bytes: number) =>
      `Four zeros mark the end, and ${bytes} padding ${bytes === 1 ? 'byte fills' : 'bytes fill'} the room your text left over.`,
    full: 'Four zeros mark the end, and 17 characters leave no room to fill.',
    check: 'The hatched squares are seven check bytes, which come last and are worked out from everything before them.',
    mask: 'Before it finishes, the encoder flips some squares in a fixed pattern, so the code no longer shows the bits as they were laid.',
  },
  key: {
    header: 'The header: 4 squares for the kind of text, 8 for its length',
    path: 'The path the bits follow, two squares wide',
  },
  description: {
    text: (text: string) => (text ? `A row of 17 cells holds the text “${text}”.` : 'A row of 17 cells stands empty.'),
    byte: (character: string, value: number, bits: string) =>
      `Its first character, ${named(character, 'a space')}, is byte ${value}, or ${bits} in bits, drawn large as a block of squares, two wide and four tall.`,
    code: (laid: number, total: number) => `Beside it is a small QR code with ${laid} of its ${total} data squares laid, starting at the bottom right.`,
    path: 'A line snakes up and down over the rest to show where the other bits go.',
    finished: 'Beside it is the finished code, in which some of the squares have been flipped.',
  },
}

/** What figure 4 sends, one byte for each of its eight characters. */
const seat = 'Seat 14B'

export const qrCodeFigure4 = {
  title: 'Corrupt a byte',
  message: seat,
  rows: { received: 'Message, as it arrived', checks: 'Check bytes, two for each repair', none: 'none', after: 'After repair' },
  slider: 'Check bytes',
  byte: (place: number, total: number, what: string, value: number, isWrong: boolean) =>
    `Byte ${place} of ${total}, ${what}, ${value}${isWrong ? ', wrong' : ''}`,
  what: {
    character: (character: string) => (character === ' ' ? 'a space' : `character ${character}`),
    unprintable: 'no printable character',
    check: 'check byte',
  },
  readouts: { wrong: 'Wrong bytes', limit: 'Can repair', of: (part: number, whole: number) => `${part} of ${whole}` },
  verdict: {
    repaired: 'Repaired',
    intact: 'Nothing to repair',
    'beyond-repair': 'Cannot be repaired',
    'wrong-message': 'Repaired, and still wrong',
    unnoticed: 'Wrong, and nothing noticed',
  },
  /** After the count that opens a caption. */
  areWrong: ['byte is wrong', 'bytes are wrong'] as const,
  /** `wrong` is that opening: "Two bytes are wrong". */
  caption: {
    intact: 'Every byte arrived as it was sent, so the message reads right with or without check bytes.',
    exact: (wrong: string, checks: number, isOne: boolean) =>
      `${wrong}, and ${checks} check bytes are just enough to put ${isOne ? 'it' : 'them'} right, because each repair takes two.`,
    odd: (wrong: string, checks: number, isOne: boolean) =>
      `${wrong}, and ${checks} check bytes put ${isOne ? 'it' : 'them'} right, but ${checks - 1} would have done, because each repair takes two.`,
    spare: (wrong: string, checks: number, limit: number) => `${wrong}, and ${checks} check bytes could have repaired ${limit}.`,
    oneCheck: 'One check byte has noticed that something is wrong, but can’t put it right, because each repair takes two.',
    beyond: (wrong: string, checks: number, limit: number) => `${wrong}, and ${checks} check bytes can repair only ${limit}.`,
    wrong: 'The repair went through without complaint, but it landed on a different message.',
    unnoticed: 'With no check bytes nothing can tell that the message is wrong, so it goes straight through.',
    cancelled: 'The wrong bytes happen to cancel out, so the check byte saw nothing.',
  },
  /** `arrived` and `after` have a number in place of each byte that stands for no printable character. */
  description: (arrived: string, checks: number, limit: number, after: string, verdict: string) =>
    `Eight bytes sent as “${seat}” have arrived as “${arrived}”, each in a box with its character and its number. ${
      checks === 0
        ? 'No check bytes came with them.'
        : `Under them ${checks === 1 ? 'stands 1 check byte' : `stand ${checks} check bytes`}, enough for ${limit === 1 ? '1 repair' : `${limit || 'no'} repairs`}.`
    } After repair the message reads “${after}”. ${verdict}.`,
}

export const qrCodeFigure5 = {
  title: 'Spread the damage',
  scratch: { name: 'Scratch', at: coin.at },
  shuffle: 'Blocks shuffled',
  strips: 'Repairs each block can make',
  readouts: {
    /** The same words as in figure 1. */
    repairs: 'Repairs used, worst block',
    bytes: 'Bytes broken',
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
    on: (bytes: number, worst: number, limit: number) =>
      `The scratch breaks ${bytes} bytes, but the shuffle shares them out, so no block loses more than ${worst} of the ${limit} it can repair.`,
    offFails: (worst: number, limit: number) => `With the shuffle off, one block has lost ${worst} bytes, and it can repair only ${limit}.`,
    offScans: (worst: number, limit: number) =>
      `With the shuffle off, it scans only because the scratch falls across two blocks, and the worst of them has used ${worst} of its ${limit} repairs.`,
  },
  key: stripKey,
  swatches: (blocks: number) => `The dark squares of blocks 1 to ${blocks}`,
  note: 'With the shuffle off this is no longer a real QR code, and only this page’s reader knows how to read it.',
  description: (shuffled: boolean, limit: number, lost: readonly number[], verdict: string) =>
    `A QR code printed on a sticker, with one upright scratch on it. Its ${lost.length} blocks are told apart by colour, and three of them also by a notch in each dark square. ${
      shuffled ? 'They are mixed together all over the code' : 'Each stands in an upright band of its own, the first at the right'
    }. Each has a strip of ${limit} boxes for the bytes it can repair, and they have lost ${lost.slice(0, -1).join(', ')} and ${lost.at(-1)}. ${verdict}.`,
}

export const qrCodeFigure6 = {
  title: 'Pick a mask',
  masks: 'Mask',
  /** A tile for a screen reader, and what stands under it in each drawing. */
  tile: (mask: number, score: number, isChosen: boolean) => `Mask ${mask}, score ${score}${isChosen ? ', the encoder’s choice' : ''}`,
  under: {
    narrow: (mask: number, score: number) => `${mask}: ${score}`,
    wide: (mask: number, score: number) => `Mask ${mask}\n${score}`,
  },
  heading: { narrow: 'Mask: score', wide: 'Lowest score wins' },
  mark: { label: 'Mark on the code', none: 'None', runs: 'Runs', patches: 'Patches', lookalikes: 'Stripes' },
  readouts: { score: 'Score', points: 'points', runs: 'Runs', patches: 'Patches', lookalikes: 'Stripes', balance: 'Balance' },
  verdict: { same: 'Same message', different: 'Reads the wrong text' },
  caption: {
    chosen: (mask: number) =>
      `The same message can be drawn eight ways, and this encoder keeps mask ${mask} because it has the fewest points against it.`,
    other: (mask: number, score: number, gap: number, best: number) =>
      `Mask ${mask} has ${score} points against it, ${gap} more than mask ${best}, but the code still reads as the same address.`,
    runs: (marks: number, points: number) => `The ${marks} runs of five or more squares in one colour cost ${points} points between them.`,
    patches: (marks: number, points: number) => `The ${marks} two-by-two patches in one colour cost ${points} points between them.`,
    lookalikes: (marks: number, points: number) =>
      marks === 1
        ? `The one stripe that looks like a slice through a corner marker, with four light squares at one end, costs ${points} points, real marker or not.`
        : `The ${marks} stripes that look like a slice through a corner marker, each with four light squares at one end, cost ${points} points, real markers or not.`,
    noLookalikes: 'No stripe here looks like a slice through a corner marker with four light squares at one end, so this rule costs nothing.',
  },
  description: (size: number, mask: number, score: number, isChosen: boolean) =>
    `A QR code ${size} squares a side, and beside it eight small tiles that show the mask patterns, each with its score. Mask ${mask} is selected, with a score of ${score}${isChosen ? ', the lowest' : ''}. Drawn with any of the eight, the code carries the same message.`,
  note: 'The dark squares on a tile are the ones its mask flips between dark and light. No mask touches the markers.',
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
    lost: 'The logo sits on a corner marker, so this page’s reader can’t find the code, though it could still rebuild the message.',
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
        ? `A strip of ${limit} boxes stands for the bytes the code can repair, and the logo has broken ${lost[0]}.`
        : `Each of the code’s ${lost.length} blocks has a strip of ${limit} boxes for the bytes it can repair, and they have lost ${lost.slice(0, -1).join(', ')} and ${lost.at(-1)}.`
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
  /** The note of a figure that has those strips, because ₹0 under a bank looks like an empty account. */
  stripNote: 'The amounts under the banks show how your account and the shop’s have changed, not what’s in them.',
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
    /** The official name of the message on show. Not "Real name", which reads as the shop's while the shop's name is looked up. */
    name: 'Officially',
    names: {
      notYet: () => 'nothing yet',
      noMessage: () => 'not a message',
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
  /** The phone, the speaker and the two accounts, as they stand at the step on show. */
  description: (phone: string, isSounding: boolean, yours: string, shops: string) =>
    `Six parties to a payment. On the left are your finger, a phone with your app’s bank behind it and, below them, your bank; on the right, the shop’s payment bank with an address book, a speaker that stands for the shop and, below them, the bank that holds the shop’s account. Lines join the phone and the three banks to the switch in the middle, and none of those four to another. The phone says “${phone}”, and the speaker ${isSounding ? 'is sounding' : 'is quiet'}. Your account: ${yours}. The shop’s account: ${shops}.`,
}
/** What is wrong with a link, for the verdict and under its field, where two of them say more. A verdict fits on one line of a phone. */
const linkProblems = {
  noAddress: 'The code needs an address',
  badAddress: 'An address looks like name@provider',
  noName: 'The code needs a name',
  badText: 'That character can’t go in a link',
  tooBig: 'The name won’t fit a code this small',
  notANumber: 'An amount takes digits, not commas',
  notPositive: 'The amount has to be more than ₹0',
  tooManyDecimals: 'An amount has two decimals at most',
}

export const upiPaymentFigure2 = {
  title: 'Read the shop’s code',
  fields: { am: 'Amount in rupees, or leave it empty', pn: 'Shop’s name', pa: 'Shop’s address' },
  hint: {
    am: 'In digits, with two decimals at most',
    pn: 'Up to 24 letters, fewer in Hindi or Bengali',
    pa: 'English letters, digits, dots and hyphens, and one @',
  },
  verdict: { good: 'A link, with no money in it', ...linkProblems },
  error: {
    ...linkProblems,
    badAddress: 'An address looks like name@provider, in English letters',
    tooBig: 'Too long, as letters outside English take more room',
  },
  readouts: { link: 'Link', characters: 'characters', payer: 'Who sets the amount', fixed: 'the shop', open: 'the payer' },
  squares: ['square', 'squares'] as const,
  /** Under the sticker. */
  warning: { invented: 'This shop does not exist', typed: 'Please don’t pay this code' },
  /** The four pieces of the link, by their balloons. */
  pieces: {
    start: 'How a payment link starts',
    pa: 'The shop’s address',
    pn: 'The shop’s name (%20 is a space)',
    am: 'The amount',
  },
  noAmount: 'No amount in this one',
  caption: {
    start: 'The code holds one short link: the shop’s address and name, no money, and normally no account number.',
    amount: (amount: string) => `With ${amount} in the code the payer can’t change the amount; without one, they type it.`,
    noAmount: 'With no amount in the code, the payer types one.',
    pa: 'The address decides who gets paid, and the name printed above the code doesn’t.',
    pn: 'A changed name wouldn’t fool a real app, which has to show the name fetched from the bank’s side.',
    problem: 'The drawing still shows the last version that worked.',
  },
  note: 'Meena Stores and its address are invented. Please don’t pay this code, or any that you make from it.',
  /** Read out after every change of the drawing. The rest would not tell one amount from another. */
  say: (squares: string, amount: string | null) => `${squares} wide${amount ? `, asking for ${amount}` : ''}`,
  description: (shop: string, squares: string, address: string, amount: string | null, warning: string) =>
    `A shop’s payment sticker, with the name ${shop} above a QR code ${squares} wide. The link inside the code is written out in four parts: “upi colon slash slash pay”, the address ${address.replace('@', ' at ')}, the name ${shop}, and ${
      amount ? `an amount of ${amount}` : 'a last part that says there is no amount'
    }. ${warning}.`,
}
export const upiPaymentFigure3 = {
  title: 'Look up the address',
  map: partyMap,
  /** The card under the lens: what its party can read about the shop. */
  card: {
    fields: { shopAddress: 'Address', shopName: 'Name', shopAccount: 'Account' },
    says: {
      reads: (text: string) => text,
      unconfirmed: () => 'Not documented',
      no: () => 'Not shown in full',
    },
  },
  verdict: {
    you: 'You see a name',
    app: 'Doesn’t need the account number',
    switch: 'Has been told the account number',
    yourBank: 'Not documented',
    theirBank: 'Holds the account',
    shopApp: 'Turns the address into an account',
  },
  caption: (amount: string) => ({
    start:
      'The address is a nickname: your app can pay with it alone, and the shop’s payment bank turns it into an account number.',
    you: 'You see the address and a name, and an app may show you at most the last four digits of the account number.',
    app: 'Your app can pay with the address alone, and no public document says whether it’s ever told the account number.',
    switch: 'The switch asked which account the address means, and the shop’s payment bank told it.',
    yourBank: `Your bank is asked to take out ${amount}, and no public document says what it’s told about the shop.`,
    theirBank:
      'The switch gives their bank the account number; that it knows the shop’s name is inferred, since it holds the account.',
    shopApp: 'This bank gave the shop its address and keeps the book that says which account the address means.',
  }),
  /** The arrow on the drawing. */
  key: 'How the party under the lens was told',
  /**
   * The card for a screen reader, after every move and in the description. The sign in an address is spoken as a word, and an
   * account number digit by digit.
   */
  aloud: (party: string, rows: string[][]) =>
    `${party}. ${rows.map(([field, value]) => `${field}, ${value!.replace('@', ' at ').replace(/\d(?=\d)/g, '$& ')}.`).join(' ')}`,
  /** `arrow` is the names of the two parties it runs between, if there is one. */
  description: (card: string, arrow?: string[]) =>
    `The six parties of figure 1, with a round lens over one of them and a card that lists what this party can read about the shop. Under the lens: ${card}${
      arrow ? ` An arrow shows how it was told: ${arrow.map((party) => party[0]!.toLowerCase() + party.slice(1)).join(' to ')}.` : ''
    }`,
}
export const upiPaymentFigure4 = {
  title: 'Carry the PIN',
  map: partyMap,
  field: {
    label: 'A made-up PIN, four or six digits',
    /** By what the PIN still needs before it can be sent. The warning stays under the field whatever is typed. */
    help: {
      ready: 'Make one up. Don’t type your real PIN here.',
      empty: 'Type four or six digits. Don’t type your real PIN here.',
      length: 'A PIN has four or six digits. Don’t type your real PIN here.',
      notDigits: 'Digits only. Don’t type your real PIN here.',
    },
  },
  /** On the phone, one for each digit. */
  dots: (digits: number) => '•'.repeat(digits),
  /** Under your bank. */
  checked: 'Checked here',
  /** What the lens finds, on the card. `holder` is the balloon of the party with the key, or its name when it is read out. */
  card: {
    typedIt: () => 'You typed it.',
    sealed: (holder: string) => `Locked. Only ${holder} has the key to this one.`,
    opensAndRelocks: (holder: string) => `Opens it, then locks it again for ${holder}.`,
    opensAndChecks: () => 'Opens it and checks it.',
    no: () => 'The PIN isn’t sent here.',
  },
  holders: { switch: 'the switch', yourBank: 'your bank' },
  verdict: {
    typedIt: 'You know it',
    sealed: 'Can’t read it',
    opensAndRelocks: 'Can read it',
    opensAndChecks: 'Can read it, and checks it',
    no: 'Nothing to read',
  },
  caption: {
    start:
      'As NPCI’s published guidelines describe it, the PIN leaves your phone locked, the switch opens it and locks it again for your bank, and only your bank checks it.',
    you: 'You type the PIN on NPCI’s own number pad, which sits inside your app, and the rules say the app must not be able to read it.',
    app: 'Your app and its bank carry the PIN locked with the switch’s key, and they can’t open it.',
    switch: 'The switch opens the PIN, locks it again with your bank’s key and passes it on, as NPCI’s published guidelines describe it.',
    yourBank: 'Your bank opens the PIN, and only your bank decides whether it’s right.',
    theirBank: 'Their bank only has to add the money, so the PIN isn’t sent to it.',
    shopApp: 'The shop’s payment bank is asked which account to pay, and the PIN isn’t sent to it.',
  },
  /** The boxes on the card, for somebody who hears them: the digits a party can read, or how many it can't. */
  boxes: {
    read: (digits: string) => `The PIN is ${digits}.`,
    locked: (count: string) => `${count} boxes stand empty.`,
  },
  key: 'A locked PIN, with the number of whoever has the key',
  description: (party: string, card: string) =>
    `The six parties of figure 1, and the way the PIN goes from your finger into the phone, on to the switch and from there to your bank. On the line to the switch is a padlock marked 3, the number of the switch. An open padlock stands inside the switch, and on the line to your bank is one marked 4, your bank’s number. Under your bank it says that the PIN is checked there. A lens lies over number ${party}, and a card says what that party can read. ${card}`,
}
export const upiPaymentFigure5 = {
  title: 'Break a hop',
  map: partyMap,
  handle: 'Break',
  /** Where the break is. It heads the choice of what the break does, and a screen reader hears it as the marker moves. */
  stops: {
    accountReply: `The answer to ${partyMap.says.accountAsk}`,
    debitReply: `Your bank’s answer to ${partyMap.says.debitRequest}`,
    creditRequest: `The request to their bank, ${partyMap.says.creditRequest}`,
    creditReply: `Their bank’s answer to ${partyMap.says.creditRequest}`,
    payResult: `The news to your app, ${partyMap.says.payResult}`,
  },
  kinds: { fail: 'Fails at once', stall: 'Goes silent' },
  /** Why a hop has only one of the two, by the one it has. */
  only: {
    fail: 'If it went missing, it would look like no answer.',
    stall: 'The payment is done, so its news can only get lost.',
  },
  send: 'Send payment',
  later: { label: 'Later, if it’s pending, their bank', creditedLate: 'Adds the money', returnedLate: 'Sends it back' },
  readouts: {
    left: 'To put right',
    nothing: 'nothing',
    within: (amount: string, days: string) => `${amount}, within ${days}`,
    days: ['day', 'days'] as const,
  },
  verdict: (amount: string) => ({
    set: 'Not sent yet',
    sending: 'On its way',
    pending: 'Pending: out of your account, not confirmed at the shop',
    failed: 'Not paid, and no money moved',
    returned: 'Not paid: the money was taken and put back',
    creditedLate: 'Paid, late',
    returnedLate: `Not paid: ${amount} came back later`,
    confirmedLate: 'Paid, though your app found out late',
  }),
  /** The block under the map. The limits are dated, because NPCI has changed them before. */
  waits: {
    heading: { atMost: 'Longest waits allowed, Sep 2026', atLeast: 'Shortest wait allowed, Sep 2026' },
    names: {
      debitReply: 'Answer',
      debitCheckReply: 'Check',
      creditReply: 'Answer',
      creditCheckReply: 'Check',
      creditUndoReply: 'Undo',
      payResult: 'Before asking',
    },
    time: { atMost: (time: string) => time, atLeast: (time: string) => `${time} or more` },
    none: {
      refused: 'No waiting. The answer was no.',
      silent: 'No published limit for this wait.',
      unreachable: 'No waiting. Out of reach counts as a no.',
    },
  },
  caption: (amount: string) => ({
    'before addressRefused': 'Now the shop’s payment bank will refuse to say which account to pay.',
    'before addressUnanswered': 'Now the shop’s payment bank won’t answer.',
    'before debitDeclined': 'Now your bank will refuse to take the money out.',
    'before debitUnanswered': 'Now your bank won’t answer.',
    'before bankUnreachable': 'Now their bank will be out of reach.',
    'before creditDeclined': 'Now their bank will refuse the money.',
    'before creditUnanswered': 'Now their bank won’t answer.',
    'before noticeLost': 'Now the result will get lost on its way to your app.',
    sending: 'Playing at an invented speed, with any waiting cut short.',
    addressRefused: 'The shop’s payment bank refused to say which account to pay, so the switch never asked your bank for anything.',
    addressUnanswered: 'Nobody told the switch which account to pay, so it never asked your bank for anything.',
    debitDeclined:
      'Your bank said no, perhaps because the PIN was wrong or the balance too low, and their bank was never asked.',
    debitUnanswered:
      'Your bank went silent, so the switch checked once and then asked it to undo the debit, which gives back anything it had taken; here that was nothing.',
    bankUnreachable: `The switch couldn’t reach their bank, so it asked yours to put the ${amount} back.`,
    creditDeclined: `Their bank refused the money, so the switch asked yours to put the ${amount} back.`,
    creditUnanswered: `Their bank went silent after your money was taken, so the payment is pending: ${amount} is out of your account, and the switch can’t tell whether it reached the shop’s.`,
    creditedLate: `Later their bank went through its records and confirmed the credit, so the shop has its ${amount}.`,
    returnedLate: `Later their bank sent the money back, and yours put ${amount} back into your account.`,
    noticeLost:
      'The shop was told but your app wasn’t, so after a minute or more your app’s bank asked the switch and learnt that the payment had worked.',
  }),
  /** What the speaker shows, for the description. */
  speaker: {
    waiting: 'is quiet',
    paid: 'sounds',
    failed: 'has a cross on it',
    pending: 'has a question mark on it',
  },
  description: (now: { stop: string; kind: string; phone: string; speaker: string; yours: string; shops: string; waits: string }) =>
    `The six parties to a payment, joined through the switch in the middle, with one hop broken. ${now.stop}: ${now.kind.toLowerCase()}. The phone says “${now.phone}”, and the speaker that stands for the shop ${now.speaker}. Your account: ${now.yours}. The shop’s account: ${now.shops}. ${now.waits}`.trim(),
}
export const upiPaymentFigure6 = {
  title: 'Settle up',
  banks: {
    monsoon: 'Monsoon Bank',
    lantern: 'Lantern Bank',
    peepal: 'Peepal Bank',
    jackfruit: 'Jackfruit Bank',
  },
  settle: 'Settle',
  send: 'Send a day of payments',
  /** Over the two sides of the axis. */
  sent: 'Sent',
  received: 'Received',
  payments: ['payment', 'payments'],
  time: {
    name: 'Time of day',
    at: {
      start: () => 'Start of the day, nothing sent',
      during: (time: string, payments: string) => `${time}, ${payments} sent`,
      end: (_: string, payments: string) => `End of the day, ${payments} sent`,
    },
  },
  /** What a bank does once its two sides are set against each other. */
  due: {
    pays: (amount: string) => `pays ${amount}`,
    gets: (amount: string) => `gets ${amount}`,
    even: () => 'owes nothing',
  },
  verdict: {
    empty: () => 'Nothing sent yet',
    owed: (sent: string) => `${sent} to sort out`,
    settled: (_: string, moved: string) => `${moved} settles it all`,
  },
  readouts: {
    payments: 'Payments',
    sent: 'Sent in all',
    moved: 'Moves between banks',
    notYet: 'not settled',
  },
  /** One of the banks that pay, for the captions after settling. */
  from: (amount: string, bank: string) => `${amount} from ${bank}`,
  caption: {
    day: (sent: string, payments: string, cancelled: string) =>
      `On this invented day the customers of four banks sent each other ${sent} in ${payments}, and ${cancelled} of what the banks owe each other cancels out.`,
    empty: (opens: string) => `Nothing has gone out yet, because the day starts at ${opens}, when the first of its ten settlement rounds opens.`,
    sending: 'Each payment leaves one bank owing another: a bar on the left grows by its amount, and so does one on the right.',
    soFar: (time: string, payments: string) => `By ${time}, ${payments} have gone out, and each one leaves one bank owing another.`,
    settled: (amounts: string, payers: number, payments: string) =>
      `${amounts} ${payers === 1 ? 'covers' : 'cover'} all ${payments}, and the money moves between the banks’ accounts at the central bank.`,
    settledSoFar: (amounts: string, payers: number, payments: string) =>
      `${amounts} ${payers === 1 ? 'covers' : 'cover'} all ${payments} so far.`,
  },
  key: [
    'A line for each payment, taller for more money; payments in the same minute share one',
    'The close of one of the day’s ten settlement rounds, as of September 2026',
  ],
  note: 'Real banks settle round by round, ten times a day. This figure settles everything sent so far in one go, and leaves out fees and corrections.',
  /** For a screen reader, with the amounts written out. */
  row: {
    sent: (bank: string, sent: string, received: string) => `${bank} sent ${sent} and received ${received}`,
    settled: (bank: string, due: string) => `${bank} ${due}`,
  },
  description: (place: string, rows: string, isSettled: boolean) =>
    `A day of payments between four invented banks stands on a scale from 21:00 one evening to 21:00 the next, with a line for each payment, a mark at the close of each of ten settlement rounds and a handle for the time. ${place}. Under the scale each bank has a bar to the left for what its customers sent and a bar to the right for what they received. ${rows}. ${
      isSettled ? 'Each pair of bars has shrunk to the difference between the two.' : 'Nothing has been settled yet.'
    }`,
}
// upi-payment: end

// phone-location: begin
const satellite = (letter: string) => `Satellite ${letter}`

/** The verdicts of figures 1 and 6. In every figure of this essay the same outcome has the same words. */
const grades = { tight: 'Tight fix', loose: 'Loose fix', poor: 'Poor fix', 'no-fix': 'No useful fix' }

/** The two numbers beside a dot and its oval. `none` stands in for both when there is no dot. */
const dotReadouts = { miss: 'Dot off by', reach: 'Uncertainty', none: 'no fix' }

const truePlace = 'The triangle: where the phone really is'

interface LayoutInWords {
  /** How far the dot is off, and how far the oval reaches. */
  miss: string
  reach: string
  /** The widest part of the circle round the phone without a satellite, in degrees. */
  gap: number
  /** How far off the other place is, when two fit. */
  other: string
}

export const phoneLocationFigure1 = {
  title: 'Drag the satellites',
  satellite,
  at: (hour: number, distance: string) => `${hour} o’clock from the phone, ${distance} away`,
  again: 'Measure again',
  readouts: dotReadouts,
  verdict: { ...grades, 'two-places': 'Two places fit' },
  caption: {
    start: ({ miss }: LayoutInWords) =>
      `With satellites spread round the phone, the dot is ${miss} off; crowded to one side, they would stretch the oval.`,
    again: ({ miss }: LayoutInWords) => `Same satellites, new timings: this time the dot is ${miss} off, and the oval is the same size.`,
    tight: ({ miss, reach }: LayoutInWords) =>
      `The satellites cover enough of the circle round the phone to hold the oval to ${reach}, and the dot is ${miss} off.`,
    loose: ({ gap, reach }: LayoutInWords) => `With no satellite in ${gap}° of the circle round the phone, the oval stretches to ${reach}.`,
    'poor-one-side': () => 'All four satellites stand on one side, so the phone knows its direction from them far better than its distance.',
    'poor-two-groups': () => 'The satellites stand in two groups, which holds the phone in one direction and leaves it loose in the other.',
    'two-places': ({ other }: LayoutInWords) =>
      `A second place, ${other} away, fits these timings about as well, so the phone can’t tell which of the two it is in.`,
    'no-fix': () => 'The satellites give the phone too few different directions to work out a place.',
  },
  key: ['The dot: where the phone says it is', 'The oval: the phone is inside it 19\u00a0times\u00a0in\u00a020', truePlace],
  description: (hours: readonly number[], fix: { miss: string; reach: string } | null) =>
    `A phone seen from the front, with a small map on its screen and four satellites round it. From the phone, satellite A stands at ${hours[0]} o’clock, B at ${hours[1]}, C at ${hours[2]} and D at ${hours[3]}. ${
      fix
        ? `A dot on the map marks where the phone says it is, ${fix.miss} from where it really is, and an oval round the dot, reaching ${fix.reach}, shows how unsure it is.`
        : 'The screen is hatched and crossed out, because the phone has no useful fix.'
    }`,
}
export const phoneLocationFigure2 = {
  title: 'One distance, one circle',
  satellite: satellite('A'),
  at: (distance: string) => `${distance} from the phone`,
  verdict: 'Somewhere on this circle',
  readouts: { time: 'Signal took', unit: 'billionths of\u00a0a\u00a0second', distance: 'Distance' },
  caption: ({ time, distance }: { time: string; distance: string }) =>
    `The signal took ${time} billionths of a second, so the phone is ${distance} from the satellite, and so is every other point on the circle.`,
  key: ['The phone', 'Places that fit just as well'],
  description: (distance: string) =>
    `A satellite with a circle round it. The phone stands on the circle, ${distance} from the satellite. Dashed phones stand at other places on the same circle, at the same distance, and the timing of one signal can’t tell them apart from the real one.`,
}
export const phoneLocationFigure3 = {
  title: 'Three circles, one point',
  satellite,
  phone: 'Phone',
  fromPhone: (distance: string) => `${distance} from the phone`,
  fromSatellites: ([a, b, c]: readonly string[]) => `${a} from A, ${b} from B, ${c} from C`,
  miss: 'Circle C misses by',
  verdict: { 'one-place': 'One place fits', 'two-places': 'Two places fit', touch: 'The circles only touch' },
  caption: {
    'one-place': (miss: string) => `Circles A and B cross in two places, but circle C misses the second one by ${miss}, which leaves one.`,
    close: () => 'The phone is about in line with A and B, so their crossings lie close together and C has little to settle.',
    'two-places': () => 'With the satellites in a line, circle C runs through both crossings, so the phone could be in either place.',
    touch: () => 'With all four in line, the circles only graze each other, and a small error moves the answer a long way.',
  },
  key: ['The phone', 'Where circles A and B also\u00a0cross'],
  description: {
    'one-place': (away: string, miss: string) =>
      `Three satellites, each in the middle of a circle that runs through the phone. The circles round A and B cross a second time, ${away} from the phone, but the circle round C misses that place by ${miss}. Only one place fits all three.`,
    close: () =>
      'Three satellites, each in the middle of a circle that runs through the phone. The circles round A and B cross a second time within 20 metres of it, because the phone is about in line with those two.',
    'two-places': (away: string) =>
      `Three satellites in a line, each in the middle of a circle that runs through the phone. All three circles cross a second time, ${away} from the phone, so two places fit.`,
    touch: () => 'Three satellites and the phone, all in one line. The circles round the satellites touch at the phone, and no two of them cross.',
  },
}
interface ErrorInWords {
  /** "500 billionths of a second" */
  error: string
  /** What radio covers in that time. */
  distance: string
  /** Football pitches, to the nearest half. 0 when the distance is no match for them. */
  pitches: number
}

/** Half a pitch, one, and so on to three. */
const pitchCounts = ['half a', 'one', 'one and a half', 'two', 'two and a half', 'three']
const inPitches = (pitches: number, kind = '') => `${pitchCounts[pitches * 2 - 1]} ${kind}${pitches > 1 ? 'pitches' : 'pitch'}`

export const phoneLocationFigure4 = {
  title: 'Turn time into distance',
  slider: 'Timing error',
  unit: { one: 'billionth of a second', many: 'billionths of a second' },
  /** On the drawing, where the slider has said already what they are billionths of. */
  mark: { one: 'billionth', many: 'billionths' },
  readout: 'Distance wrong by',
  verdict: {
    right: () => 'Right on the phone',
    ruler: () => 'About a school ruler too far',
    'part-car': () => 'Less than a car length too far',
    cars: (cars: number) => (cars === 1 ? 'About one car length too far' : `About ${cars} car lengths too far`),
    pitches: (pitches: number) => `About ${inPitches(pitches)} too far`,
  },
  caption: {
    right: () => 'With the timing exactly right, the circle runs through the phone.',
    'too-far': ({ error, distance }: ErrorInWords) => `An error of ${error} puts the phone ${distance} too far from the satellite.`,
    pitches: ({ error, distance, pitches }: ErrorInWords) =>
      `An error of ${error} puts the phone ${distance} too far from the satellite, about ${inPitches(pitches, 'football ')}.`,
  },
  key: ['The true distance', 'The distance the phone measures', 'Football pitches, 100\u00a0m\u00a0each'],
  note: (short: string, long: string) => `Radio covers ${short} in a billionth of a second, and\u00a0${long}\u00a0in\u00a0a\u00a0millionth.`,
  /** `error` is null when the timing is right. */
  description: (error: Omit<ErrorInWords, 'pitches'> | null) =>
    `A satellite and a phone, 300 metres apart. A circle round the satellite runs through the phone. ${
      error
        ? `With a timing error of ${error.error} the phone measures a distance ${error.distance} too long, and a second, larger circle passes that far beyond it.`
        : 'The timing is right, so the distance that the phone measures gives the same circle.'
    } Below, three football pitches lie end to end, starting straight under the phone.`,
}
interface ClockInWords {
  /** What the phone takes off every timing, in billionths of a second. */
  off: string
  /** How far every circle misses the phone. */
  miss: string
}

export const phoneLocationFigure5 = {
  title: 'Fix the phone’s clock',
  /** Short, so that its value stays on the line beside it on the narrowest phones: the title names the clock. */
  slider: { label: 'Correction', unit: 'billionths of a second' },
  solve: 'Solve',
  readout: 'Each circle',
  miss: {
    'too-big': (miss: string) => `${miss} too big`,
    meet: () => 'just right',
    'too-small': (miss: string) => `${miss} too small`,
  },
  verdict: { 'too-big': 'The circles are too big', meet: 'The circles meet', 'too-small': 'The circles are too small' },
  caption: {
    start: ({ miss }: ClockInWords) => `The phone’s clock is fast, so all three circles run past the phone by the same ${miss}.`,
    'too-big': ({ off, miss }: ClockInWords) => `Taking ${off} billionths of a second off every timing leaves each circle ${miss} too big.`,
    meet: ({ off }: ClockInWords) =>
      `Two circles cross at many settings, but all three meet only at ${off} billionths of a second, the clock’s error.`,
    'too-small': ({ off, miss }: ClockInWords) =>
      `Taking off ${off} billionths of a second is too much, and every circle now stops ${miss} short of the phone.`,
    guess: () => 'The phone starts from a guess of its own, with its clock uncorrected.',
    'first-try': ({ off }: ClockInWords) =>
      `First try: the phone takes off ${off} billionths of a second, which is too much, and moves its guess.`,
    'next-try': ({ off }: ClockInWords) => `Second try: ${off} billionths, and the guess is almost there.`,
    solved: ({ off }: ClockInWords) =>
      `Three tries give both answers: where the phone is, and that its clock was ${off} billionths of a second fast.`,
  },
  /** Read out when the phone has finished, ahead of the readout. */
  solved: (off: string) => `The circles meet. The clock was ${off} billionths of a second fast`,
  key: ['The phone', 'How far each circle misses', 'The dot: the phone’s guess at where it is'],
  /** `guess` is how far the dot stands from the phone, when there is one. */
  description: (state: 'too-big' | 'meet' | 'too-small', miss: string, guess: string | null) =>
    `Three satellites, A, B and C, in a wide triangle with the phone inside it. ${
      state === 'meet'
        ? 'The circle round each one runs right through the phone.'
        : `The circle round each one is ${miss} ${state === 'too-big' ? 'too big and runs past the phone' : 'too small and stops short of the phone'}. The miss is the same for all three, because one clock caused it.`
    }${guess === null ? '' : ` A dot marks the phone’s guess at where it is, ${guess} off.`}`,
}
interface RingInWords {
  /** How far the oval reaches, and how far it reached at rest. */
  reach: string
  first: string
  /** The one is this many times the other: 1.5 or a whole number from 2, and `isMore` when it is more than that. */
  times: number
  isMore: boolean
}

export const phoneLocationFigure6 = {
  title: 'Bunch them up',
  satellite,
  at: (hour: number) => `${hour} o’clock from the phone`,
  readouts: { covered: 'Directions covered', reach: dotReadouts.reach },
  degrees: (value: number) => `${value}°`,
  spokenDegrees: (value: number) => `${value} degrees`,
  verdict: grades,
  caption: {
    start: () =>
      'With satellites all round, twenty readings lie close together; with all four in a bunch, the same timing noise would scatter them.',
    spread: ({ reach }: RingInWords) =>
      `The satellites still cover about half the ring or more, so nearly all the readings stay within ${reach} of the phone.`,
    stretched: ({ reach, first, times, isMore }: RingInWords) =>
      `The timing noise hasn’t changed, but the oval now reaches ${reach}, ${isMore ? 'more than ' : ''}${
        times === 1.5 ? 'one and a half times' : times === 2 ? 'twice' : `${times} times`
      } the ${first} it started with.`,
  },
  key: [truePlace, 'The oval: 19\u00a0readings\u00a0in\u00a020 should land inside it'],
  note: 'Each dot is one reading. The ring shows direction, not distance.',
  description: (hours: readonly number[], covered: string, reach: string) =>
    `A ring with four satellites on it and the phone in its middle. From the phone, satellite A stands at ${hours[0]} o’clock, B at ${hours[1]}, C at ${hours[2]} and D at ${hours[3]}, which covers ${covered} of the ring. Twenty small dots mark twenty position readings, and the oval round them reaches ${reach} from where the phone really is.`,
}
/** What the captions of figure 7 may need, as it is printed. */
interface CityInWords {
  /** How many signals the phone hears, out of how many, and how many of them are late or never come. */
  heard: number
  total: number
  late: number
  blocked: number
  /** The first two again as words, for the start of a sentence: "Five". */
  opening: { heard: string; late: string }
  /** How far the dot is off, how far the oval reaches, and how far the dot of the satellites alone is off. */
  miss: string
  reach: string
  alone: string
}

export const phoneLocationFigure7 = {
  title: 'Walk into the city',
  phone: {
    name: 'Phone',
    at: (heard: number, total: number, miss: string | null) => `${heard} of ${total} signals heard, ${miss ? `dot ${miss} off` : 'no dot'}`,
  },
  help: 'Wi-Fi and cell help',
  reflections: 'Reflections from walls',
  readouts: { ...dotReadouts, heard: 'Signals heard', of: (part: number, whole: number) => `${part} of ${whole}` },
  verdict: {
    'no-fix-indoors': 'No fix indoors',
    'no-fix': 'No fix',
    wrong: 'Wrong without knowing it',
    close: 'The dot is close',
    off: 'The dot is a little off',
    jumped: 'The dot has jumped',
  },
  caption: {
    start: ({ miss }: CityInWords) => `Buildings block two of the six signals and bounce another, so the dot is ${miss} off.`,
    clear: ({ opening, miss }: CityInWords) => `${opening.heard} clear signals reach the phone here, and the dot is ${miss} off.`,
    blocked: ({ blocked, total, reach }: CityInWords) =>
      `Buildings block ${blocked} of the ${total} signals, so the phone is less sure and the oval reaches ${reach}.`,
    late: ({ late, opening, miss }: CityInWords) =>
      `${opening.late} ${late === 1 ? 'signal arrives late off a wall' : 'signals arrive late off walls'}, and the dot is ${miss} off.`,
    shared: ({ opening, miss }: CityInWords) =>
      `${opening.late} signals are late, but the phone mostly blames its clock, so the dot is only ${miss} off.`,
    outside: ({ late, miss }: CityInWords) =>
      `${late === 1 ? 'A late signal has' : 'Late signals have'} put the dot ${miss} away, in an oval that misses the phone.`,
    'too-few': ({ heard, total }: CityInWords) =>
      `${heard ? `Only ${heard}` : 'None'} of the ${total} signals ${heard === 2 ? 'get' : 'gets'} through here, and even on a flat map the phone needs 3.`,
    indoors: () => 'Nothing gets through these walls, so the satellites are no use in here.',
    'no-fix': () => 'The signals that get through come from too few different directions to work out a place.',
    help: ({ miss, alone }: CityInWords) => `With the help the dot is ${miss} off, and without it ${alone}.`,
    'help-same': ({ miss }: CityInWords) => `With the help the dot is ${miss} off, the same as without it.`,
    'help-needed': ({ miss }: CityInWords) => `With the help the dot is ${miss} off, and without it there would be no dot at all.`,
    'help-only': ({ miss }: CityInWords) =>
      `No signal gets through here, so the dot is the guess from Wi-Fi and cell towers, ${miss} off.`,
  },
  /** On the wall that a signal came off: how much further it went. */
  detour: (length: string) => `+${length}`,
  key: [
    'The dot: where the phone says it is',
    'A signal off a wall, and how much further it went',
    'A blocked signal',
    'Wi-Fi and cell help: the rough place it gives',
  ],
  /** Parts of one sentence of the description. `names` are letters: "B, C and D". */
  signals: {
    direct: (names: string, count: number) => `${count === 1 ? 'the one' : 'those'} from ${names} ${count === 1 ? 'arrives' : 'arrive'} straight`,
    reflected: (names: string, count: number, detour: string) =>
      count === 1
        ? `the one from ${names} comes off a wall after going ${detour} further`
        : `those from ${names} come off walls after going up to ${detour} further`,
    blocked: (names: string, count: number) => `${count === 1 ? 'the one' : 'those'} from ${names} ${count === 1 ? 'is' : 'are'} stopped by buildings`,
  },
  description: (place: 'corner' | 'indoors' | 'outdoors', signals: string, miss: string | null, help: boolean) =>
    `Seen from above, a street runs from open ground into a city of four buildings, with six satellites round the edge of the map. The phone stands ${
      { corner: 'at the first corner', indoors: 'inside a building', outdoors: 'outdoors' }[place]
    }. Of the six signals, ${signals}. ${miss ? `The dot is ${miss} from the phone.` : 'There is no dot, because the phone has no fix.'}${
      help ? ' A circle marks the rough place from Wi-Fi and cell towers.' : ''
    } This is a model: timing noise of 5 metres, a phone that allows for 20 metres of error in each signal, and a Wi-Fi and cell guess that is always 24 metres out, to the same side, with a spread of 20 metres.`,
}
// phone-location: end

// blood-donor: begin
/** Under the names that lib/blood gives them, with a hyphen for the minus sign. */
const bloodGroups = {
  'O-': 'O negative',
  'O+': 'O positive',
  'A-': 'A negative',
  'A+': 'A positive',
  'B-': 'B negative',
  'B+': 'B positive',
  'AB-': 'AB negative',
  'AB+': 'AB positive',
}

/** The two choices that set a blood group. `spoken` is for a screen reader, which may skip a bare sign. */
const groupPicker = {
  patient: 'Patient’s group',
  sign: 'Sign',
  signs: { '+': { text: '+', spoken: 'Positive' }, '-': { text: '−', spoken: 'Negative' } },
}

/** The names on the invented map. In a sentence they are "the city" and "the near town". */
const places = { city: 'City', 'town-1': 'Near town', 'town-2': 'Middle town', 'town-3': 'Far town' }

/** Whole kilometres from the nearest place, or null inside it. The nearest never comes to 1. */
const whereIs = (place: keyof typeof places, km: number | null) =>
  `${km === null ? 'in' : `${km} kilometres from`} the ${places[place].toLowerCase()}`

const hospital = {
  name: 'Hospital',
  at: (place: keyof typeof places, km: number | null) => whereIs(place, km).replace(/^i/, 'I'),
}

const canBeAsked = (people: number) =>
  people === 0 ? 'Nobody can be asked' : `${people} ${people === 1 ? 'person' : 'people'} can be asked`

/** What `match` in lib/blood counts, which is all a caption needs. */
interface Counts {
  donors: number
  compatible: number
  eligible: number
  inRadius: number
}
const liveWithin = ({ eligible, inRadius }: Counts, km: string) =>
  `pass the matching rules, and ${inRadius} of the ${eligible} ${inRadius === 1 ? 'lives' : 'live'} within ${km} of the hospital.`

export const bloodDonorFigure1 = {
  title: 'Move the hospital',
  groups: bloodGroups,
  picker: groupPicker,
  places,
  hospital,
  /** Read out before the verdict, which often stays the same. */
  say: (where: string, group: string) => `${where}, ${group}`,
  verdict: canBeAsked,
  readouts: { nearest: 'Nearest', none: 'none' },
  sieve: {
    donors: 'Donors on the map',
    compatible: 'Right blood group',
    eligible: 'Pass the rules',
    inRadius: (km: string) => `Within ${km}`,
  },
  caption: {
    'some-suit': (counts: Counts, group: string, km: string) =>
      `Of ${counts.donors} invented donors, ${counts.compatible} have a group that suits ${group}, ${counts.eligible} of those ${liveWithin(counts, km)}`,
    'everybody-suits': (counts: Counts, group: string, km: string) =>
      `All ${counts.donors} invented donors have a group that suits ${group}, ${counts.eligible} of them ${liveWithin(counts, km)}`,
    nobody: ({ eligible }: Counts, group: string, km: string) =>
      `All ${eligible} people who have the right group for ${group} and pass the rules live more than ${km} from the hospital.`,
  },
  key: {
    found: 'Can be asked',
    out: 'Right group, but ruled out or too far',
    wrong: 'Wrong group for this patient',
  },
  /** Only a screen reader says it, so its units are written out. */
  description: (place: keyof typeof places, away: number | null, group: string, radius: string, people: number, nearest: string) =>
    `A map of an invented region, 140 by 100 kilometres, with a city, three towns and 300 donors. The hospital stands ${whereIs(place, away)}, and the circle around it has a radius of ${radius}. The circle holds ${
      people === 0
        ? `nobody who can be asked for a patient who is ${group}`
        : `${people} ${people === 1 ? 'person' : 'people'} who can be asked for a patient who is ${group}, and the nearest is ${nearest} away`
    }.`,
}
export const bloodDonorFigure2 = {
  title: 'Who can give to whom',
  groups: bloodGroups,
  /** On the grid. The library writes its minus sign as a hyphen. */
  short: (group: string) => group.replace('-', '−'),
  axes: { patient: 'Patient', donor: 'Donor' },
  handle: groupPicker.patient,
  given: { label: 'What is given', options: { 'red-cells': 'Red cells', plasma: 'Plasma' } },
  /** Both, because either can change while the verdict stays the same. */
  say: (group: string, given: string) => `${group}, ${given.toLowerCase()}`,
  verdict: (groups: number) => (groups === 8 ? 'All 8 groups can give' : `${groups} of the 8 groups can give`),
  /** `patient` is a whole group for red cells and only its letter for plasma, and so are the donors. */
  caption: {
    'red-cells-own': (patient: string) =>
      `By the ordinary rule an ${patient} patient takes red cells from ${patient} donors only, although those donors can give to all eight groups.`,
    'red-cells-some': (patient: string, donors: string) =>
      `${patient.startsWith('B') ? 'A' : 'An'} ${patient} patient can take red cells from ${donors} donors.`,
    'red-cells-all': (patient: string) => `An ${patient} patient can take red cells from donors of all eight groups.`,
    'plasma-own': (patient: string) =>
      `Plasma turns the letters round: an ${patient} patient can take it from ${patient} donors only, although ${patient} plasma can go to all eight groups.`,
    'plasma-some': (patient: string, donors: string) =>
      `${patient.startsWith('B') ? 'A' : 'An'} ${patient} patient can take plasma from ${donors} donors, and the plus or minus makes no difference.`,
    'plasma-all': (patient: string) =>
      `Plasma turns the letters round: an ${patient} patient can take it from donors of all eight groups, and the plus or minus makes no difference.`,
  },
  /** The full rows, then the full columns. On two lines beside the wide drawing. */
  names: {
    'red-cells': ['O negative can give\nto all eight', 'AB positive can take\nfrom all eight'],
    plasma: ['AB, either sign, can\ngive to all eight', 'O, either sign, can\ntake from all eight'],
  },
  key: {
    'red-cells': ['Full row: O negative can give to all eight', 'Full column: AB positive can take from all eight'],
    plasma: ['Full rows: AB, either sign, can give to all eight', 'Full columns: O, either sign, can take from all eight'],
    tick: 'Can give, by the ordinary rule',
  },
  description: (given: 'red-cells' | 'plasma', givers: string, takers: string, patient: string, donors: string, groups: number) =>
    `A grid of the eight blood groups, donors down the side and patients along the top, with a tick where the donor’s ${
      given === 'plasma' ? 'plasma suits' : 'red cells suit'
    } the patient. ${givers} donors have a tick in every column. ${takers} patients have a tick in every row. The frame is on ${patient} patients, who have ${
      groups === 8 ? 'a tick in every row' : `${groups} ${groups === 1 ? 'tick' : 'ticks'}, from ${donors} donors`
    }.`,
}
export const bloodDonorFigure3 = {
  title: 'Mix two bloods',
  groups: bloodGroups,
  /** Both pickers have a choice called "Sign", so its options say aloud whose sign it is. */
  pickers: {
    donor: {
      label: 'Donor’s group',
      sign: groupPicker.sign,
      signs: { '+': { text: '+', spoken: 'Donor positive' }, '-': { text: '−', spoken: 'Donor negative' } },
    },
    patient: {
      label: groupPicker.patient,
      sign: groupPicker.sign,
      signs: { '+': { text: '+', spoken: 'Patient positive' }, '-': { text: '−', spoken: 'Patient negative' } },
    },
  },
  /** Read out before the verdict, which many picks leave the same. */
  say: (donor: string, patient: string) => `Donor ${donor}, patient ${patient}`,
  /** By what `reaction` in lib/blood says comes of it. */
  verdict: {
    clear: 'Compatible',
    attacked: 'Not compatible',
    sensitises: 'No attack yet, but usually avoided',
  },
  names: {
    donor: (group: string) => `Donor, ${group}`,
    patient: (group: string) => `Patient, ${group}`,
    bare: 'No A, B or D',
    antibodies: { narrow: 'Antibodies', wide: 'Antibodies in the patient’s plasma' },
    noAntibodies: 'No antibodies\nto A or B',
    mixture: 'The donor’s cells in the patient’s plasma',
  },
  /** `markers` is "A", "B" or "A and B", the ones that the antibodies lock on to. */
  caption: {
    attacked: (markers: string, areBoth: boolean) =>
      `The donor’s cells carry ${markers}, which the patient’s own cells lack, so antibodies already in the plasma lock on to ${areBoth ? 'both' : 'it'}.`,
    'attacked-and-d': (markers: string) =>
      `The donor’s cells carry ${markers}, which antibodies already in the plasma lock on to, and D, which is also new to this patient.`,
    'd-is-new': () =>
      'D is new to this patient, who has no antibody to it yet but will usually make one, which could attack D positive cells next time.',
    'no-antibodies': () =>
      'The patient’s own cells carry both A and B, so their plasma has no antibodies to either, and nothing here locks on to the donor’s cells.',
    'no-markers': () => 'The donor’s cells carry none of the three markers, so none of the antibodies here lock on to them.',
    'same-markers': () =>
      'The patient’s own cells carry every A, B or D marker that the donor’s cells do, so none of the antibodies here lock on to them.',
  },
  key: {
    A: 'A marker',
    B: 'B marker',
    D: 'D marker, the plus in a blood group',
    antibody: 'An antibody, shaped to fit one marker',
    later: 'An antibody this patient may make later',
  },
  note: 'This is a first meeting between the two bloods.',
  /** Each list is "A", "A and D" and so on, or empty. */
  description: (
    donor: string,
    patient: string,
    { carried, own, antibodies, attacked }: { carried: string; own: string; antibodies: string; attacked: string },
    dIsNew: boolean,
  ) =>
    `The donor is ${donor}, and their red cells carry ${carried ? `${carried} markers` : 'none of the markers A, B and D'}. The patient is ${patient}: their own cells carry ${
      own || 'none of the three'
    }, and their plasma holds ${antibodies ? `antibodies shaped to fit ${antibodies}` : 'no antibodies to A or B'}. In the mixture below, ${
      attacked
        ? `the antibodies to ${attacked} have locked on to the donor’s cells, which are hatched and crossed`
        : `nothing has locked on to the donor’s cells`
    }.${dIsNew ? ' A dashed outline stands for an antibody to D, which this patient may make later.' : ''}`,
}
export const bloodDonorFigure4 = {
  title: 'Count the rare ones',
  groups: bloodGroups,
  picker: groupPicker,
  /** "O−", for a drawing with no room for the name. */
  short: (group: string) => group.replace('-', '−'),
  verdict: {
    some: (people: number, crowd: number) => `${people} in ${crowd} can give`,
    all: (people: number) => `All ${people} can give`,
  },
  readouts: { share: 'Of the study’s donors' },
  /** `letter` and `group` are the patient's. */
  caption: {
    'own-group': (people: number, group: string) =>
      `Only the ${people} ${group} people in this crowd can give red cells to an ${group} patient.`,
    negatives: (people: number, group: string) =>
      `Only ${group} and O negative people can give to this patient: ${people} in this crowd.`,
    'one-letter': (people: number) => `Anyone with group O, of either sign, can give to this patient: ${people} in this crowd.`,
    'two-letters': (people: number, _: string, letter: string) =>
      `Anyone with group ${letter} or O, of either sign, can give to this patient: ${people} in this crowd.`,
    'own-group-absent': (people: number, group: string) =>
      `An ${group} patient has ${people} possible donors here, none of them ${group}.`,
    everybody: (_: number, group: string) => `Everyone in this crowd can give red cells to an ${group} patient.`,
  },
  key: { found: 'Can give', out: 'Red cells don’t suit this patient' },
  note: (oneIn: number, donors: string) =>
    `Nobody here is AB negative, because only about 1 donor in ${oneIn} is. The crowd follows a study of ${donors} blood donors in five Indian cities, 2009 to 2011, and the split into eight groups is our own calculation.`,
  /** `able` and `rest` are lists such as "O negative 2 and O positive 35". Everybody can give when `rest` is empty. */
  description: (crowd: number, people: number, group: string, able: string, rest: string) =>
    `A crowd of ${crowd} people whose blood groups follow a study of Indian blood donors. Of the ${crowd}, ${people} can give red cells to a patient who is ${group}. Counted by group, those who can give are ${able}.${
      rest && ` The rest are ${rest}.`
    }`,
}
export const bloodDonorFigure5 = {
  title: 'Apply the rules',
  switches: {
    approved: 'Approved donor',
    age: 'Age',
    weight: 'Weight',
    gap: 'Wait between donations',
    haemoglobin: 'Haemoglobin',
    tests: 'Past test results',
  },
  /** Read out before the verdict. */
  say: (name: string, isOn: boolean) => `${name}, ${isOn ? 'on' : 'off'}`,
  verdict: (left: number, donors: number) => `${left} of ${donors} can be asked`,
  /** The rules as a caption calls them. */
  rules: {
    approved: 'approval check',
    age: 'age limits',
    weight: 'weight limit',
    gap: 'wait between donations',
    haemoglobin: 'haemoglobin limit',
    tests: 'check on past test results',
  },
  /** No switch ever changes the count by fewer than two, so there is no form for one person. */
  caption: {
    'all-on': (left: number, donors: number, wait: number) =>
      `These six rules from Haemologix leave ${left} of the ${donors} invented donors whose red cells suit an O positive patient, and rule ${wait}, the wait between donations, stops the most.`,
    /** Names the last rule too, because the people whom its switch brought back are yellow. */
    'all-off': (rule: string, donors: number, tooRecent: number) =>
      `With the ${rule} off too, no rule is left and all ${donors} can be asked, ${tooRecent} of whom gave blood too recently to give again.`,
    off: (rule: string, people: number, number: number) =>
      `Without the ${rule}, ${people} more people can be asked, each still marked\u00a0${number}.`,
    on: (rule: string, people: number) => `With the ${rule} back, ${people} fewer people can be asked.`,
  },
  key: {
    approved: 'The donor’s registration is approved',
    age: (least: number, most: number) => `Aged ${least} to ${most}`,
    weight: (kg: number) => `At least ${kg}\u00a0kg (India’s national minimum is 45\u00a0kg for a 350\u00a0ml donation)`,
    gap: (men: number, women: number) => `${men} days since the last donation for men, ${women} for women`,
    haemoglobin: (men: number, women: number) =>
      `Haemoglobin of at least ${men.toFixed(1)}\u00a0g/dL for men and ${women.toFixed(1)} for women (the national minimum is 12.5 for everyone)`,
    tests: 'Every test result on file is negative',
    passes: 'Can be asked',
    stopped: 'Stopped first by the rule whose number it holds',
  },
  description: (donors: number, left: number, stops: string) =>
    `Circles in rows stand for the ${donors} invented donors whose red cells suit an O positive patient. ${
      left === donors
        ? 'No rule is on, so all of them can be asked.'
        : `The rules that are on leave ${left} who can be asked. The other ${donors - left} are dashed, and each holds the number of the first rule that stopped that person: ${stops}.`
    }`,
  stops: (rule: number, people: number) => `rule ${rule} stops ${people}`,
}
/** What the captions of figure 6 take. Distances come with their unit, people with their noun. */
interface SearchStep {
  group: string
  km: string
  /** Since the request, and until the next step. */
  minute: number
  wait: number
  thin: number
  inCircle: string
  asked: number
  /** "2 more people". */
  more: string
}

export const bloodDonorFigure6 = {
  title: 'Widen the search',
  groups: bloodGroups,
  picker: groupPicker,
  places,
  people: ['person', 'people'] as const,
  morePeople: ['more person', 'more people'] as const,
  handle: 'Edge of the search circle',
  /** Read out before the verdict, which often stays the same. */
  say: (group: string, km: string) => `${group}, ${km}`,
  verdict: {
    soFar: (people: string) => `${people} asked so far`,
    inAll: (people: string) => `${people} asked in all`,
  },
  readouts: { minute: 'Since the request', inCircle: 'Found in the circle' },
  axis: {
    circle: 'Circle, km',
    minute: 'Minute',
    asked: 'Asked',
    askedAt: (km: string, people: number) => `${km}, ${people} asked`,
  },
  caption: {
    thin: ({ km, inCircle, group, wait, thin }: SearchStep) =>
      `Within ${km} of the hospital only ${inCircle} can be asked for ${group}, so the search widens after ${wait} minutes; with more than ${thin} it would wait an hour.`,
    full: ({ km, inCircle, group, asked }: SearchStep) =>
      `Within ${km} of the hospital ${inCircle} can be asked for ${group}, so the first ${asked} get the request now and have an hour to answer before the search widens.`,
    new: ({ minute, km, more }: SearchStep) =>
      `After ${minute} minutes with no yes, the circle grows to ${km} and the request reaches ${more}.`,
    mostlyOld: ({ minute, km, asked }: SearchStep) =>
      `After ${minute} minutes with no yes, the circle grows to ${km} and the next ${asked} people are asked, most of whom were inside the old circle already.`,
    old: ({ minute, km, asked }: SearchStep) =>
      `After ${minute} minutes with no yes, the circle grows to ${km} and the next ${asked} people are asked, all of whom were inside the old circle already.`,
    lastNew: ({ minute, km, more }: SearchStep) =>
      `After ${minute} minutes the circle reaches its limit of ${km} and the request goes to ${more}; if nobody says yes, Haemologix asks nearby facilities to check their stock.`,
    lastOld: ({ minute, km, asked }: SearchStep) =>
      `After ${minute} minutes the circle reaches its limit of ${km}, and the next ${asked} people all come from inside the old one; if nobody says yes, Haemologix asks nearby facilities to check their stock.`,
  },
  key: {
    found: 'Asked now',
    asked: 'Asked earlier, no yes',
    waiting: 'Inside the circle, not asked',
    out: 'Right group, but ruled out or too far',
    wrong: 'Wrong group for this patient',
  },
  note: (most: number) =>
    `This is a critical request for two units, sent to at most ${most} people at each step, and here nobody ever says yes.`,
  /** Only a screen reader says it, so its units are written out. */
  description: ({ group, circles, minutes, km, inCircle, now, earlier, waiting }: Record<'group' | 'circles' | 'minutes' | 'km' | 'inCircle', string> & Record<'now' | 'earlier' | 'waiting', number>) =>
    `A map of an invented region, 140 by 100 kilometres, with a city, three towns and 300 donors. The hospital stands in the city, in the middle of four search circles with radii of ${circles} kilometres, and a time axis starts them at ${minutes} minutes. The search for a patient who is ${group} has reached the circle with a radius of ${km}, which holds ${inCircle} who can be asked. Asked now: ${now}. Asked earlier: ${earlier}. Not asked: ${waiting}.`,
}
/** What a caption of figure 7 needs. The rate, the kilometres and the name of the group come ready to print. */
interface RunFacts {
  group: string
  rate: string
  asked: number
  widest: string
  /** From the first yes to the hospital. */
  away: string
}
/** What `whereabouts` in lib/blood gives. */
interface Whereabouts {
  place: keyof typeof places
  km: number | null
}
const peopleAsked = (people: number) => `${people} ${people === 1 ? 'person' : 'people'}`
const firstYesAfter = (minutes: number) => `after ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`

export const bloodDonorFigure7 = {
  title: 'Run the whole request',
  groups: bloodGroups,
  picker: groupPicker,
  places,
  hospital,
  /** The rate is the reader's to set, because no published one is fit to cite. */
  rate: 'People who say yes, your assumption',
  again: 'Run it again',
  /** What is set, read out before the verdict once any of it has changed. */
  say: (where: string, group: string, rate: string) => `${where}, ${group}, ${rate} say yes`,
  verdict: (minutes: number | null) => (minutes === null ? 'Nobody said yes' : `First yes ${firstYesAfter(minutes)}`),
  readouts: {
    widest: 'Widest circle',
    runs: 'Runs with a yes',
    found: (found: number, runs: number) => `${found} of ${runs}`,
  },
  sieve: {
    donors: 'Donors on the map',
    compatible: 'Right blood group',
    eligible: 'Pass the rules',
    inRadius: (km: string) => `Within ${km}`,
    asked: 'Asked',
    sayYes: 'Would say yes',
    confirmed: 'First yes',
  },
  /** For a first yes whose distance rounds to nothing. */
  under: (km: string) => `less than ${km}`,
  caption: {
    'first-yes': ({ group, rate, asked, away }: RunFacts) =>
      `Assuming ${rate} of people say yes, this ${group} request asked ${peopleAsked(asked)} and got its first yes from ${away} away; another run can end differently.`,
    nobody: ({ group, rate, asked, widest }: RunFacts) =>
      `Assuming ${rate} of people say yes, this ${group} request widened to ${widest} and asked ${peopleAsked(asked)}, and none said yes; another run may find somebody.`,
    'nobody-ever': ({ group, asked, widest }: RunFacts) =>
      `If nobody ever says yes, this ${group} request still widens to ${widest}, asks ${peopleAsked(asked)} and finds nobody.`,
  },
  key: {
    yes: 'First yes: a person, not yet a unit of blood',
    asked: 'Asked',
    waiting: 'Inside the circle, not asked',
    out: 'Right group, but ruled out or too far',
    wrong: 'Wrong group for this patient',
  },
  /** Only a screen reader says it, so its units are written out. `yes` is null for a run that ended with nobody. */
  description: (
    at: Whereabouts,
    { group, rate, asked, widest, away }: RunFacts,
    left: Counts & { sayYes: number },
    yes: (Whereabouts & { minutes: number }) | null,
  ) =>
    `The map from figure 1 with one run of a request drawn on it, for a patient who is ${group} and assuming ${rate} of people say yes when asked. The hospital stands ${whereIs(at.place, at.km)}, and the search went out to ${widest}. Rows count who is left at each stage: ${left.donors} donors, ${left.compatible} with the right group, ${left.eligible} who pass the rules, ${left.inRadius} within ${widest}, ${asked} asked and ${left.sayYes} who would say yes. ${
      yes
        ? `The first yes came ${firstYesAfter(yes.minutes)}, from somebody who lives ${whereIs(yes.place, yes.km)}, ${away} from the hospital.`
        : 'Nobody said yes.'
    }`,
}
// blood-donor: end

// phone-ring: begin
/** What the phone is doing, in figures 1 and 6. */
const phoneStates = { locked: 'Locked', 'in-use': 'In use', dnd: 'Do Not Disturb', saver: 'Battery Saver' }

/** The day Android's pages and code were read, for the notes. tests/ring/essay.test.ts holds it to the library's date. */
const androidReadOn = '29 December 2026'

export const phoneRingFigure1 = {
  title: 'Flip the phone’s state',
  state: 'Phone state',
  states: phoneStates,
  call: 'Call the phone',
  token: 'Pager’s call',
  /** Beside the drawing. The mark for the state stands on the phone, and under both of these the phone is locked. */
  stateNames: { ...phoneStates, dnd: 'Do Not Disturb, locked', saver: 'Battery Saver, locked' },
  callNames: { 'full-screen': 'The call has the whole screen', banner: 'The call has a banner', silent: 'The call is in the list' },
  ways: 'Three ways the same call can land',
  landings: { 'full-screen': 'Whole screen', banner: 'Banner', silent: 'List only' },
  key: ['The phone’s state', 'What the call gets'],
  readouts: { screen: 'The call gets', sound: 'Sound', basis: 'How sure' },
  screen: { 'full-screen': 'the whole screen', banner: 'a banner', silent: 'one line in the list' },
  sound: { ringtone: 'ringtone', none: 'none' },
  basis: { documented: 'documented', 'platform-source': 'read in Android’s code', inferred: 'inferred from the rules' },
  verdict: {
    'full-screen': 'Rings, on the whole screen',
    banner: 'Rings, in a banner',
    silent: 'Silent',
    inferred: 'Should ring',
  },
  caption: {
    locked:
      'This phone is locked, so a call from the app Pager takes the whole screen and rings; in use it would get a banner, and on Do Not Disturb one silent line in a list.',
    'in-use': 'You’re using the phone, so the call rings but gets only a banner at the top, which stays until you deal with it.',
    dnd: 'Do Not Disturb holds the call back as one silent line in the list, unless you’ve let Pager through.',
    saver:
      'Battery Saver holds apps back in the background, but here you’ve exempted Pager from battery limits; without that, whether it rings depends on the phone maker.',
  },
  /** For a press that changes nothing else. */
  sayAgain: 'The call arrived again.',
  description: (state: keyof typeof phoneStates, landing: 'full-screen' | 'banner' | 'silent') => {
    const phone = {
      locked: 'A locked phone',
      'in-use': 'A phone in use, with an app open',
      dnd: 'A locked phone on Do Not Disturb',
      saver: 'A locked phone in Battery Saver',
    }
    const call = {
      'full-screen': 'an incoming call fills its screen, and sound comes from both sides',
      banner: 'an incoming call has a banner at the top of its screen, and sound comes from both sides',
      silent: 'the call is one line in the list on its screen, and there is no sound',
    }
    const end = { 'full-screen': 'the whole screen', banner: 'the banner', silent: 'the line in the list' }
    return `${phone[state]}: ${call[landing]}. Beside it, three small phones show the ways the same call can land: on the whole screen, as a banner, or as one line in the list. An arrow points at ${end[landing]}.`
  },
  note: (android: number) =>
    `A model of Android ${android}, from its documentation and published code as they stood on ${androidReadOn}. It hasn’t been checked against a real phone.`,
}
/** The six stops of the relay, in figures 2 and 6. */
const relayStops = { server: 'Server', 'push-network': 'Push network', phone: 'Phone', app: 'App', screen: 'Screen', voice: 'Voice' }

/** Which two of them a break stands between, by the handover it is on. */
const relayGaps = {
  send: 'server and push network',
  deliver: 'push network and phone',
  start: 'phone and app',
  show: 'app and screen',
  join: 'screen and voice',
}

export const phoneRingFigure2 = {
  title: 'Follow the ring',
  stops: relayStops,
  onYourPhone: 'On your phone',
  break: 'Break',
  breakAt: (handover: keyof typeof relayGaps | null) => (handover ? `Between ${relayGaps[handover]}` : 'Not in use'),
  readouts: { done: 'Handovers done', limit: 'Time limit', second: 'Second try' },
  done: (done: number, all: number) => `${done} of ${all}`,
  limit: {
    server: (time: string) => `${time} to start the voice`,
    'push-network': (time: string) => `${time} to arrive`,
    phone: () => 'not published',
    app: (time: string) => `${time} to show the call`,
    screen: (time: string) => `${time} to answer`,
    voice: (time: string) => `${time} to talk`,
  },
  second: {
    unneeded: () => 'not needed so far',
    again: (wait: string) => `in ${wait}`,
    message: () => 'none, just a message',
  },
  verdict: { waiting: 'Not ringing yet', ringing: 'The phone rings', through: 'You hear the voice', stopped: 'The call stops here' },
  /** For each stop the call gets to, and for each handover that loses it. */
  caption: {
    server: 'Five handovers stand between Pager’s server and a voice in your ear, and a call can be lost at any of them.',
    'push-network': 'Google’s push network has the message, and all it carries is a call ID.',
    phone: 'The push has reached your phone, and because it was sent as urgent it may wake a sleeping one.',
    app: 'Android has let Pager start its call service; an app in the background normally can’t, but an urgent push is one of the exceptions.',
    screen: 'The call is on the screen and the phone rings, for 40 seconds at most.',
    voice: 'You answered and the phone joined the voice, which was ready before the push left the server.',
    send: 'Google’s push network never took the push, and in that case Pager skips the second try and leaves a message in the app.',
    deliver: 'The phone was offline and the push expired after a minute; the server hears nothing, and gives up after 2\u00a0min 20\u00a0s.',
    start: 'Android refused to start the call service, so the app reports a failure at once.',
    show: 'The call never showed or sounded, so after 40 seconds it counts as missed.',
    join: 'You answered, but the phone couldn’t join the voice, and the app reports a failure.',
  },
  description: (stop: string, broken: keyof typeof relayGaps | null) =>
    `Six stops joined by five handovers: server, push network, phone, app, screen, voice. The phone, app and screen are inside an outline marked “On your phone”. The call is at this stop: ${stop.toLowerCase()}. ${
      broken
        ? `A break lies between ${relayGaps[broken]}, hatched and crossed, and whatever comes after it is dashed.`
        : 'A break that can cut any handover lies beside them, not in use.'
    }`,
}
/** The end of a caption for a refusal at night, which only an always-call sender with night calls on can reach. */
const untilQuietEnds = (until: string) => `, held until ${until} because it’s quiet hours.`

/** What the drawing shows of the five doors. */
const doorStories = {
  'never-list': 'The first, for senders you never want a call about, is shut, so the email stops there. The other four are never tried, and the phone gets no call.',
  'quiet-hours': 'The first is open. The second, for quiet hours, is shut, so the email stops there. The other three are never tried, and the phone gets no call.',
  'too-old': 'The first two are open. The third, for old emails, is shut, so the email stops there. The other two are never tried, and the phone gets no call.',
  'thread-rang': 'The first three are open. The fourth, for a thread that has just rung, is shut, so the email stops there. The last is never tried, and the phone gets no call.',
  'daily-limit': 'The first four are open. The last, for the number of calls in a day, is shut, so the email stops there and the phone gets no call.',
  'all-clear': 'All five are open, and the phone at the end is ringing.',
}

export const phoneRingFigure3 = {
  title: 'Should it ring at all?',
  time: 'Time of day',
  quiet: 'Quiet hours',
  quietLong: (from: string, to: string) => `Quiet hours, ${from} to ${to}`,
  sender: 'The sender',
  senders: { never: 'Never call', none: 'On no list', always: 'Always call' },
  age: 'Age of the email',
  calls: 'Calls already made today',
  thread: 'This thread rang in the last 2 hours',
  night: 'Night calls for always-call senders',
  /** What stands on the drawing. Under the wide one a name breaks at \n, and beside the narrow one that is a space. */
  email: 'An urgent\nemail',
  phone: 'Your\nphone',
  phoneGets: { call: 'Gets a call', none: 'No call' },
  /** Each says what has to be true to get through. */
  doors: {
    'never-list': 'Not on the\nnever-call list',
    'quiet-hours': 'Outside\nquiet hours',
    'too-old': '30 minutes\nold at most',
    'thread-rang': 'Thread silent\nfor 2 hours',
    'daily-limit': 'Under 5\ncalls today',
  },
  values: {
    old: (age: string) => `${age} old`,
    silent: 'Yes',
    rang: 'No',
    calls: (count: number) => `${count} so far`,
    waived: 'Let through',
  },
  readouts: { gets: 'You get', words: 'Pager’s own words' },
  gets: {
    call: () => 'a call now',
    message: () => 'a message now',
    held: (clock: string) => `a message at ${clock}`,
    digest: (clock: string) => `the digest at ${clock}`,
  },
  verdict: {
    'all-clear': 'Pager calls you',
    'never-list': 'No call for this sender',
    'quiet-hours': 'No call in quiet hours',
    'too-old': 'No call for an old email',
    'thread-rang': 'No call for this thread',
    'daily-limit': 'No more calls today',
  },
  /** Given the time, and when quiet hours start and end. */
  caption: {
    quiet: (now: string, from: string, to: string) =>
      `At ${now} Pager itself refuses to ring: quiet hours run from ${from} to ${to}, so this email waits until they’re over and reaches you as a message.`,
    'quiet-always': (_: string, __: string, to: string) =>
      `Even a sender on your always-call list waits until ${to}, because night calls are switched off.`,
    'quiet-night': (_: string, __: string, to: string) =>
      `Night calls help only the senders on your always-call list, so this email waits until ${to}.`,
    waived: () => 'It’s quiet hours, but this sender is on your always-call list and night calls are on, so Pager calls you.',
    clear: () => 'Every door is open, so Pager places the call; from here it’s up to the network and the phone.',
    'never-list': () =>
      'You put this sender on your never-call list, so the email goes in the daily digest and Pager checks nothing else.',
    'too-old': () => 'Pager won’t ring about an email more than 30 minutes old, so this one becomes a message.',
    'too-old-held': (_: string, __: string, to: string) =>
      `Pager won’t ring about an email more than 30 minutes old, so this one becomes a message${untilQuietEnds(to)}`,
    'thread-rang': () => 'Pager rang about this thread in the last 2 hours, so the new email becomes a message.',
    'thread-rang-held': (_: string, __: string, to: string) =>
      `Pager rang about this thread in the last 2 hours, so the new email becomes a message${untilQuietEnds(to)}`,
    'daily-limit': () => 'Pager has made its 5 calls for the day, so this email becomes a message.',
    'daily-limit-held': (_: string, __: string, to: string) =>
      `Pager has made its 5 calls for the day, so this email becomes a message${untilQuietEnds(to)}`,
  },
  description: (now: string, from: string, to: string, rule: keyof typeof doorStories) =>
    `A day from noon to noon, with quiet hours marked from ${from} to ${to} and the time set to ${now}. Below it, an urgent email has to get through five doors in a row to reach your phone, one door for each of Pager’s rules. ${doorStories[rule]}`,
}
export const phoneRingFigure4 = {
  title: 'Wake a sleeping phone',
  /** \n marks the line break of the wide drawing; the narrow one puts a space there. */
  tracks: { ordinary: 'An ordinary alert', call: 'A call', lowered: 'A call, treated\nas ordinary' },
  /** Beside the wide drawing, and in the key of the narrow one. */
  parts: { servers: 'Google’s servers', phone: 'The sleeping phone', window: 'Maintenance window' },
  handles: { ordinary: 'Ordinary alert', call: 'Call' },
  /** Where a handle stands and what comes of it, for a screen reader. */
  sentAt: {
    arrives: (sent: string, arrives: string) => `Sent ${sent}, arrives ${arrives}`,
    rings: (sent: string) => `Sent ${sent}, rings at once`,
    dropped: (sent: string) => `Sent ${sent}, dropped`,
    'no-right': (sent: string) => `Sent ${sent}, arrives but can’t start a call`,
  },
  lower: 'Google treats this app’s calls as ordinary',
  dropped: (wait: string) => `Dropped after ${wait}`,
  readouts: { wait: 'The alert waits', arrives: 'The alert arrives', call: 'The call' },
  noWait: 'no time',
  at: (time: string) => `at ${time}`,
  rings: (time: string) => `rings at ${time}`,
  never: 'never rings',
  verdict: { rings: 'The call rings at once', dropped: 'The call is dropped', 'no-right': 'The call can’t start' },
  caption: {
    start: () =>
      'Both were sent at 01:30: the call rang at once, and the ordinary alert waited for the sleeping phone’s next maintenance window, at 03:05.',
    window: (sent: string, arrives: string) => `Sent at ${sent}, the alert waits on Google’s servers until a window opens at ${arrives}.`,
    open: (sent: string) => `A window happens to be open at ${sent}, so even an ordinary alert goes straight through.`,
    morning: () => 'No window opens before you pick the phone up at 08:00, so that’s when the alert arrives.',
    call: (sent: string) => `The call was sent at ${sent} as urgent, and an urgent alert may wake the phone at any time of night.`,
    dropped: () =>
      'Treated as ordinary, the call has to wait like any other alert, but it’s worthless after a minute, so Google’s servers drop it.',
    'no-right': () =>
      'A window is open, so the call reaches the phone, but it has lost its urgent priority, and Android won’t let the app start it.',
  },
  /** `wait` is null for an alert that finds a window open. */
  description: (
    ordinary: { sent: string; arrives: string; wait: string | null },
    call: { sent: string; ends: 'rings' | 'dropped' | 'no-right' },
  ) => {
    const goes = ordinary.wait
      ? `waits on Google’s servers for ${ordinary.wait}, and reaches the phone at ${ordinary.arrives}`
      : 'and reaches the phone at once'
    const ends = {
      rings: 'goes straight through, and the phone rings',
      dropped: 'has to wait like an ordinary alert, and Google’s servers drop it after a minute',
      'no-right': 'reaches the phone while it is briefly awake, but the app can’t start the call, and nothing rings',
    }
    return `A night from 00:00 to 08:00, drawn twice. The phone sleeps, except in short maintenance windows at 01:00, 03:05 and 07:15. In the first track an ordinary alert is sent at ${ordinary.sent}${ordinary.wait ? ',' : ''} ${goes}. In the second a call sent at ${call.sent} ${ends[call.ends]}.`
  },
  note: (android: number) =>
    `The phone sleeps from 00:00 to 08:00, one night for each alert. The windows are Android ${android}’s default values at their longest, read on ${androidReadOn}. The switch assumes an app with no battery exemption; Pager asks for one, and no page covers that.`,
}
export const phoneRingFigure5 = {
  title: 'Beat the deadline',
  steps: { wake: 'Wake the app', show: 'Show the call', ringtone: 'Start the ringtone', voice: 'Connect the voice' },
  allowed: (time: string) => `${time} allowed`,
  order: 'When to show the call',
  orders: { 'show-first': 'First', 'connect-first': 'Last' },
  shows: 'Call shows',
  showsAfter: (time: string) => `${time} after waking`,
  verdict: {
    spare: (time: string) => `In time, with ${time} to spare`,
    exact: () => 'In time, nothing to spare',
    late: (time: string) => `Missed the limit by ${time}`,
  },
  caption: {
    first:
      'Once awake, an app has five seconds to show its call, and Pager does that first; the voice can take its time while the phone rings.',
    show: 'Only this step runs against the five seconds, and the call made it onto the screen in time.',
    free: 'However long this step takes, it costs nothing, because the call was on the screen before it began.',
    wake: 'Waking the app moves the whole window along, because the clock starts only when the app’s call service does.',
    'first-late': 'Showing the call took too long by itself, and Android can close an app that misses the limit.',
    'last-fits': 'It fits, but with the call shown last, every tenth of a second the ringtone and the voice take comes out of the window.',
    'last-ringtone':
      'The window closed while the app was still getting its ringtone ready, and with no call on the screen Android can close the app.',
    'last-voice':
      'The window closed while the app was still connecting the voice, and with no call on the screen Android can close the app.',
    'last-show': 'The call came last, and the window closed while the app was still showing it, so Android can close the app.',
  },
  /** `steps` holds each step's name and its length, in the order they start. */
  description: (steps: string, order: 'show-first' | 'connect-first', used: string, isLate: boolean) => {
    const next = {
      'show-first': 'Showing the call comes next, and it alone counts against the window. The ringtone and the voice start together after it.',
      'connect-first': 'The other three steps follow one another, and all of them count against the window.',
    }
    const end = isLate ? 'too late, and what runs past the end of the window is hatched' : 'inside the window'
    return `Four bars on a scale of 12 seconds. ${steps}. A window of 5 seconds opens when the app has woken. ${next[order]} The call shows ${used} after waking, ${end}.`
  },
  note: (android: number) =>
    `A model of Android ${android}: five seconds is the limit in its documentation, as read on ${androidReadOn}. The lengths of the steps are invented, not Pager’s.`,
}
/** What one try looks like on the clock of figure 6, for its description. */
interface TryInWords {
  /** `hidden` rang, but nothing showed or sounded. */
  is: 'rings' | 'hidden' | 'silent' | 'unknown'
  time: string
}

export const phoneRingFigure6 = {
  title: 'Miss the call',
  /** \n marks the line break of the narrow drawing; the wide one puts a space there. */
  rules: 'Pager’s\nrules',
  stops: relayStops,
  break: 'Break',
  gaps: relayGaps,
  breakAt: (gap: string | null) => (gap ? `Between ${gap}` : 'Not in use'),
  /** In the key, beside small drawings of the three. */
  email: 'An urgent email',
  ringing: 'The phone rings',
  message: 'The message in the app',
  minutes: (n: number, isLast: boolean) => (isLast ? `${n}\u00a0min` : String(n)),
  notDocumented: 'Not documented',
  unsure: '?',
  part: 'What to change',
  parts: { you: 'You', email: 'Email', day: 'Day', phone: 'Phone', startup: 'Start-up' },
  first: 'First ring',
  second: 'If it rings again',
  replies: { ignore: 'Ignore', decline: 'Decline', 'hang-up-early': 'Hang up', 'hear-it': 'Hear it', snooze: 'Snooze' },
  sender: 'The sender',
  senders: { never: 'Never call', none: 'On no list', always: 'Always call' },
  age: 'Age of the email',
  night: 'Night calls for always-call senders',
  time: 'Time of day',
  calls: 'Calls already made today',
  thread: 'This thread rang in the last 2 hours',
  phoneState: 'Phone state',
  phoneStates: { ...phoneStates, dozing: 'Asleep' },
  lower: 'Google treats Pager’s calls as ordinary',
  order: 'When to show the call',
  orders: { 'show-first': 'First', 'connect-first': 'Last' },
  steps: { wake: 'Wake', show: 'Show', ringtone: 'Ringtone', voice: 'Voice' },
  readouts: { rings: 'Rings you could notice', gets: 'You get', when: 'It comes' },
  gets: { handled: 'the email, read out', message: 'a message', snoozed: 'a new call', digest: 'the digest', unknown: 'who knows what' },
  when: {
    now: () => 'straight away',
    after: (time: string) => `after ${time}`,
    in: (time: string) => `in ${time}`,
    at: (time: string) => `at ${time}`,
    unknown: () => 'who knows when',
  },
  unknown: 'unknown',
  verdict: {
    digest: 'No call for this sender',
    refused: 'Pager refuses to call',
    unknown: 'Not documented',
    handledFirst: 'Heard on the first ring',
    handledSecond: 'Heard on the second ring',
    snoozed: 'Snoozed for 30 minutes',
    neverRang: 'Never rings',
    declined: 'You declined the call',
    hungUp: 'You hung up too early',
    missedTwice: 'Missed twice',
    unnoticed: 'Never noticed',
    failed: 'Never reached the voice',
  },
  /** Why Pager refused, by the rule that did. */
  because: {
    'quiet-hours': 'it’s quiet hours',
    'too-old': 'the email is over 30 minutes old',
    'thread-rang': 'this thread rang in the last 2 hours',
    'daily-limit': 'it has made its 5 calls for the day',
  },
  caption: {
    digest: () => 'The sender is on your never-call list, so the call never sets out and the email waits for the daily digest.',
    refused: ({ because, until }: { because: string; until: string | null }) =>
      `Pager refused before the call set out, because ${because}; the message comes ${until ? `at ${until}` : 'straight away'}.`,
    unknown: () =>
      'No official page says whether a call treated as ordinary still gets through to a sleeping phone when you’ve exempted the app from battery limits, as here.',
    'send-failed': () =>
      'Google’s push network never took the push, and in that case Pager skips the second try and leaves a message in the app.',
    'phone-offline': () =>
      'The phone was offline both times, so the server heard nothing and gave up after 2\u00a0min 20\u00a0s, twice.',
    'start-refused': () => 'Android refused to start the call service, so the app reported a failure, and 3 minutes later the same thing happened again.',
    'window-missed': () =>
      'The call missed the five seconds Android allows; if Android then closes the app, nobody tells the server, which waits 2\u00a0min 20\u00a0s each time.',
    'cannot-join': () => 'You answered, but the phone couldn’t join the voice; Pager counts that as a failure, which earns one more ring.',
    cannotJoinSecond: () => 'You answered the second ring, but the phone couldn’t join the voice, and Pager stops at two.',
    dnd: () => 'Do Not Disturb hid both rings, because you haven’t let Pager through, so what you chose to do never mattered.',
    hidden: () => 'The call never showed or sounded, so both tries passed without you.',
    night: ({ night }: { night: string }) =>
      `The second ring came at ${night}, inside quiet hours, because Pager doesn’t ask its rules again.`,
    'first.decline': () => 'Declining is an answer, so Pager doesn’t ring again; the email becomes a message straight away.',
    'first.hang-up-early': () => 'You hung up before hearing the email, so it becomes a message, and there’s no second ring.',
    'first.hear-it': () => 'You heard the email, so there’s nothing left for Pager to do.',
    'first.snooze': () => 'You asked for more time, so a new call comes in 30 minutes, and that one can ring twice as well.',
    'second.ignore': ({ label }: { label: string | null }) =>
      `You missed both rings, so 4\u00a0min 20\u00a0s after the first one began the email becomes a message marked “${label}”.`,
    'second.decline': () => 'You missed the first ring and declined the second, so the email becomes a message.',
    'second.hang-up-early': () => 'You missed the first ring and hung up on the second before hearing the email, so it becomes a message.',
    'second.hear-it': () => 'You missed the first ring, but Pager tried once more 3 minutes later, and you heard the email.',
    'second.snooze': () => 'You missed the first ring and snoozed the second, so a new call comes in 30 minutes.',
  },
  /** `lost` is the two stops that the call got lost between, and `ends` is what comes of it and when, or nothing where no page says. */
  description: ({ sets, lost, tries, wait, ends }: { sets: 'refused' | 'answered' | 'unanswered' | 'lost' | 'unknown'; lost: string | null; tries: TryInWords[]; wait: string; ends: string }) => {
    const relay = {
      refused: 'Pager’s rules are a door, and it is shut, so none of the six stops behind it is ever reached: server, push network, phone, app, screen, voice.',
      answered: 'An email passes Pager’s rules and travels through the server, push network, phone, app and screen to the voice.',
      unanswered: 'An email passes Pager’s rules and travels through the server, push network, phone and app to the screen. Nobody answers, so it doesn’t reach the voice.',
      lost: `An email passes Pager’s rules and sets out through six stops: server, push network, phone, app, screen, voice. It is lost between ${lost}.`,
      unknown: 'An email passes Pager’s rules and travels through the server to the push network. A question mark stands between that and the phone.',
    }
    const what = {
      rings: (time: string) => `the phone rings for ${time}`,
      hidden: (time: string) => `the call goes on for ${time} without showing or sounding`,
      silent: (time: string) => `nothing rings, and the try ends after ${time}`,
      unknown: () => 'no page says what happens',
    }
    const clock = tries.map(({ is, time }) => what[is](time)).join(`; ${wait} later, `)
    return `${relay[sets]} Below, on a clock of 8 minutes${clock ? `: ${clock}` : ', nothing rings'}.${ends && ` You get ${ends}.`}`
  },
  note: 'Your 8 seconds to respond are invented, and so is a relay that takes no time. What follows a missed start-up limit is inferred from Pager’s code; the real app shows its call after 3 seconds anyway. A ring in Battery Saver, or one Google treats as ordinary, is inferred too, with Pager exempt from battery limits.',
}
// phone-ring: end

// train-ticket: begin
/** The drawing in words, one sentence to a row. Figures 4 and 5 change some of them. */
const ticketDrawing = {
  line: 'A train line with six stations: Arkheda, Belmoti, Chitvan, Dumreli, Ekpali and Fulpeth. Under it lie the berths, and under those the queue.',
  row: (row: string, who: string) => `${row}: ${who}.`,
  holds: (name: string, from: string, to: string) => `${name} from ${from} to ${to}`,
  empty: (from: string, to: string) => `empty from ${from} to ${to}`,
  noQueue: 'Nobody is waiting.',
}

/** What every figure of this essay calls the same things. "WL" and its number stay on one line. */
const ticketWords = {
  /** Invented, and in the order of the alphabet, so that a trip can be read without the drawing. */
  stations: ['Arkheda', 'Belmoti', 'Chitvan', 'Dumreli', 'Ekpali', 'Fulpeth'],
  berth: (n: number) => `Berth ${n}`,
  shared: 'Shared',
  quotas: { GN: 'General', PQ: 'Pooled' },
  /** What a ticket says: "CNF", or "WL" and its number. */
  status: (code: string, number: number | null) => (number === null ? code : `${code}\u00a0${number}`),
  trip: (from: string, to: string) => `${from} to ${to}`,
  /** On a ticket that shares a berth, whose number is the person's and not the row's. */
  onSeat: (name: string, status: string) => `${name}, ${status}`,
  verdict: { CNF: 'You have a berth', RAC: 'You have a seat to share', WL: 'You’re still waiting', DROPPED: 'You’re not on the train' },
  readouts: { booking: 'Booking status', current: 'Current status' },
  cancel: (name: string, trip: string) => `Cancel ${name}, ${trip}`,
  cancelled: (name: string) => `${name}, cancelled`,
  hint: 'Tap a ticket on a berth to cancel it',
  drawing: ticketDrawing,
}

/** Under figures 1 and 6. */
const oursToSkip =
  'Indian Railways doesn’t publish how a berth is picked, or what happens when the first in the queue doesn’t fit a gap; here the lowest-numbered berth is given, and the list skips to the next person who fits. The train and its people are invented.'

/** What a cancellation did, for a caption: who left, who else got in, how many were ahead of you and your number now. */
interface Cancelled {
  by: string
  other: string
  ahead: number
  number: number | null
}

export const trainTicketFigure1 = {
  ...ticketWords,
  title: 'Cancel somebody',
  names: ['Meera', 'Farhan', 'Joseph', 'Kavya', 'Imran', 'Tara', 'Sunita', 'Rohan', 'Latika', 'You', 'Nikhil'],
  start: 'You’re third in the queue, but all you need is one berth that’s empty from Arkheda to Chitvan.',
  caption: {
    'in-past': ({ by, ahead }: Cancelled) =>
      `${by}’s berth came free for your whole trip, so you’re confirmed before the ${ahead === 1 ? 'person' : `${ahead} people`} ahead of you.`,
    'in-first': ({ by }: Cancelled) => `You were first in the queue, and ${by}’s berth came free for your whole trip.`,
    'in-with': ({ by, other }: Cancelled) =>
      `${by}’s berth came free for your whole trip, so you’re confirmed, and ${other} fits on the rest of it.`,
    up: ({ by, other, number }: Cancelled) =>
      `${other} was ahead of you and gets ${by}’s berth, so your number falls to ${ticketWords.status('WL', number)} and that’s all you get.`,
    passed: ({ by, other }: Cancelled) =>
      `${by}’s berth came free for ${other}’s trip but not for yours, so somebody behind you is confirmed first.`,
    nobody: ({ by }: Cancelled) => `Nobody in the queue fits what ${by} left, so nothing moves.`,
    'had-other': ({ by, other }: Cancelled) => `You already have your berth; this time it’s ${other} who fits what ${by} left.`,
    'had-nobody': ({ by }: Cancelled) => `You already have your berth, and nobody in the queue fits what ${by} left.`,
    'no-queue': ({ by }: Cancelled) => `Nobody is waiting any more, so what ${by} left stays empty.`,
  },
  note: oursToSkip,
}
// train-ticket figure 2: begin
/** Whoever a caption of figure 2 is about: their name, a berth and their trip. */
interface Sharing {
  name: string
  berth: number
  from: string
  to: string
}

export const trainTicketFigure2 = {
  ...ticketWords,
  title: 'Share one berth',
  names: ['Asha', 'Gopal', 'Rukhsar', 'Peter', 'Manju', 'Yusuf'],
  /** The value of a ticket for a screen reader: where it is, then its trip. */
  standing: (place: string, trip: string) => `${place}, ${trip}`,
  waiting: 'Waiting',
  nobody: 'Nobody has a berth yet',
  people: ['person', 'people'] as const,
  on: (people: string, berths: number) => `${people} on ${berths === 1 ? 'one berth' : 'two berths'}`,
  caption: {
    start: () => 'None of these six people is going the whole way, so more than two of them can share two berths.',
    placed: ({ name, berth, from, to }: Sharing) =>
      `${name} has berth ${berth} from ${from} to ${to}, and the rest of the way it can be somebody else’s.`,
    shared: ({ name, berth, from, to }: Sharing) =>
      `${name} can have berth ${berth} too, because nobody else on it needs it from ${from} to ${to}.`,
    off: ({ name }: Sharing) => `${name} is off again, and that stretch of the berth is empty.`,
    refused: ({ name, berth, from, to }: Sharing) =>
      `Berth ${berth} isn’t empty all the way from ${from} to ${to}, so ${name} can’t have it.`,
    stuck: () => 'Nobody else fits this way round, though five of the six do if they share the berths out differently.',
    full: ({ name }: Sharing) => `Every stretch of both berths is sold, and ${name} is the only one left without a place.`,
    five: ({ name }: Sharing) => `Five people share two berths, and no gap that’s left is long enough for ${name}.`,
  },
  line: 'A train line with six stations: Arkheda, Belmoti, Chitvan, Dumreli, Ekpali and Fulpeth. Under it lie two berths, and under those the tickets of whoever has no berth. Each ticket is as long as its trip.',
}
// train-ticket figure 2: end
// train-ticket figure 3: begin
/** Your trip in figure 3, and the berth that is empty for all of it. */
interface Travelling {
  berth: number
  from: string
  to: string
}

export const trainTicketFigure3 = {
  ...ticketWords,
  title: 'Find one berth all the way',
  names: ['Hamid', 'Ritu', 'Tashi', 'Geeta', 'You'],
  /** The two knobs on the route line. */
  ends: { from: 'Boarding station', to: 'Destination' },
  readouts: { trip: 'Your trip', empty: 'Stretches with an empty berth' },
  of: (part: number, whole: number) => `${part} of ${whole}`,
  caption: {
    split: ({ from, to }: Travelling) =>
      `Every stretch from ${from} to ${to} has an empty berth, but no berth is empty the whole way, so you wait.`,
    free: ({ berth, from, to }: Travelling) => `Berth ${berth} is empty all the way from ${from} to ${to}, so you’re confirmed.`,
  },
  note: 'In this model a ticket keeps one berth for the whole trip and gets the lowest-numbered one that fits. Both rules are ours, and no official page we found states either.',
}
// train-ticket figure 3: end
// train-ticket figure 4: begin
export const trainTicketFigure4 = {
  ...ticketWords,
  title: 'Two to a berth',
  names: ['Pooja', 'Anand', 'Zoya', 'Bashir', 'Divya', 'You'],
  // Bashir and Divya lie on a berth too, and nobody can tap them.
  hint: 'Tap a ticket on berth 1 or 2 to cancel it',
  drawing: {
    ...ticketDrawing,
    line: 'A train line with six stations: Arkheda, Belmoti, Chitvan, Dumreli, Ekpali and Fulpeth. Under it lie two berths and one more for two people to share, and under those the queue.',
    sharing: (status: string) => `On the shared berth, ${status}`,
    noSharing: 'Nobody is on the shared berth.',
  },
  start: 'Bashir and Divya share a berth and you’re waiting, so one cancellation could move all three of you.',
  caption: {
    chain: ({ by, other }: Cancelled) => `${other} gets ${by}’s berth, you get the seat ${other} leaves, and Divya moves up to ${ticketWords.status('RAC', 1)}.`,
    'chain-second': ({ by, other }: Cancelled) =>
      `Bashir was first, but ${by}’s berth only came free from Belmoti, so ${other} gets it and you get ${other}’s seat.`,
    up: ({ by, other, number }: Cancelled) => `${other} gets ${by}’s berth, so your number falls to ${ticketWords.status('RAC', number)}.`,
    in: ({ by }: Cancelled) => `${by}’s berth came free for your whole trip, so you have a berth to yourself.`,
    nobody: ({ by }: Cancelled) => `What ${by} left isn’t enough for anybody’s whole trip, so nothing moves.`,
    had: () => 'You already have a berth to yourself, so nothing changes for you.',
  },
  note: 'Indian Railways sets some berths aside for sharing. Which gap goes to whom is our rule, as in figure 1.',
}
// train-ticket figure 4: end
// train-ticket figure 5: begin
/** What figure 5's captions are told besides: whose berth it was, "General" or "Pooled". */
type CancelledIn = Cancelled & { quota: string }
const belongs = ({ by, quota }: CancelledIn) => `${by}’s berth belongs to the ${quota.toLowerCase()} quota`

export const trainTicketFigure5 = {
  ...ticketWords,
  title: 'Two number ones',
  names: ['Arjun', 'Leela', 'Salim', 'Maria', 'Vikram', 'You', 'Nisha', 'Dev'],
  drawing: {
    ...ticketDrawing,
    line: 'A train line with six stations: Arkheda, Belmoti, Chitvan, Dumreli, Ekpali and Fulpeth. Under it lie two berths of the general quota with their own queue, and below a line two berths of the pooled quota with theirs.',
    ofQuota: (row: string, quota: string) => `${row}, ${quota.toLowerCase()}`,
  },
  start: 'You’re WL\u00a01 and so is Vikram, but each of you is first in a queue for different berths.',
  caption: {
    theirs: (news: CancelledIn) => `${belongs(news)}, so it goes to ${news.other}, and your ${ticketWords.status('WL', news.number)} stays where it is.`,
    yours: (news: CancelledIn) => `${belongs(news)}, so it goes to you and not to Vikram.`,
    'yours-only': (news: CancelledIn) => `${belongs(news)}, so it goes to you, the first in that queue.`,
    goes: (news: CancelledIn) => `${belongs(news)}, so it goes to ${news.other}.`,
    nobody: (news: CancelledIn) => `${belongs(news)}, and nobody left in that queue fits it.`,
  },
  note: 'Here a cancelled berth stays in its quota until the chart is made. No official page we found says so for every quota.',
}
// train-ticket figure 5: end
// train-ticket figure 6: begin
export const trainTicketFigure6 = {
  ...ticketWords,
  title: 'Make the chart',
  names: ['Omkar', 'Sana', 'Bina', 'Kiran', 'Tenzin', 'Lata', 'Ravi', 'Mina', 'Ajay', 'Noor', 'Gita', 'Paul', 'You', 'Asif'],
  drawing: {
    ...ticketDrawing,
    line: 'A train line with six stations: Arkheda, Belmoti, Chitvan, Dumreli, Ekpali and Fulpeth. Under it lie five berths and one more that two people share, and under those a queue for each quota.',
  },
  /** One for each step. */
  captions: [
    'You’re WL\u00a05 for a short trip, and berth 4 could take you, but until the chart is made it belongs to the other quota.',
    'Sana cancels, so Ravi gets a whole berth, Ajay gets Ravi’s seat, and you’re WL\u00a04.',
    'Noor gives up waiting, which moves you to WL\u00a03 and frees nothing.',
    'The chart is being made, so the pooled quota’s empty stretches are now open to everybody.',
    'Berth 4 was empty from Arkheda to Chitvan: enough for you, and too short for Gita and Paul, who were ahead of you.',
    'Gita, Paul and Asif are dropped and, if they booked online, refunded less a small charge; Mina and Ajay share a berth and travel.',
  ],
  queue: (quota: string) => `${quota} queue`,
  /** On a stretch of the pooled quota, before the chart and once the chart has opened it to everybody. */
  empty: 'Empty',
  open: 'Open',
  rows: {
    apart: 'Berths 1 to 3 and the shared berth belong to the general quota, and berths 4 and 5 to the pooled one.',
    together: 'The two quotas are now one pool.',
    withSeat: (name: string, status: string) => `${name} with ${status}`,
    inQueue: (queue: string, status: string) => `${queue}, ${status}`,
    dropped: (names: string) => `${names} are dropped.`,
  },
  note: oursToSkip,
}
// train-ticket figure 6: end
// train-ticket figure 7: begin
/** What figure 7's captions quote: your number when you booked and just before the chart, and how many were on the lists. */
interface Run {
  first: number
  last: number
  waiting: number
}

export const trainTicketFigure7 = {
  stations: ticketWords.stations,
  quotas: ticketWords.quotas,
  shared: ticketWords.shared,
  you: 'You',
  dropped: 'Dropped',
  status: ticketWords.status,
  trip: ticketWords.trip,
  verdict: ticketWords.verdict,
  title: 'Fill the train',
  /** The two ends of your trip. */
  knobs: { from: 'Boarding station', to: 'Destination' },
  controls: { cancel: 'People who cancel', queue: 'Your queue', skip: 'The list skips whoever doesn’t fit' },
  readouts: { booking: ticketWords.readouts.booking, last: 'Just before the chart', got: 'Got in off the list' },
  got: (some: number, all: number) => `${some} of ${all}`,
  start: 'You’re WL\u00a06 for any trip on this train and in either queue, so the number can’t be what decides whether you get on.',
  caption: {
    'no-cancel': ({ waiting }: Run) => `Nobody cancelled, so nobody got in from either queue, and ${waiting} people are dropped.`,
    'held-up': () =>
      'There’s a place that’s empty for your whole trip, but somebody ahead of you doesn’t fit, and by this rule nobody may pass them.',
    outranked: () =>
      'A seat came free for your whole trip as the chart was made, but this model asks the general queue first, and it went there.',
    'first-dropped': () => 'You were first in your queue when the chart was made, and nothing was empty for your whole trip.',
    'never-moved': () => 'Your number never moved, and nothing was empty for your whole trip when the chart was made.',
    'fell-dropped': ({ first, last }: Run) =>
      `Your number fell from WL\u00a0${first} to WL\u00a0${last}, but nothing was empty for your whole trip when the chart was made.`,
    'at-chart': ({ last }: Run) =>
      `You were still WL\u00a0${last} when the chart was made; then the quotas became one pool, and that made room for you.`,
    seat: () => 'A shared berth had a seat empty for your whole trip, so you’re on the train with half a berth.',
    'seat-to-berth': () => 'You had half a berth, and when the chart opened the other quota’s berths you got a whole one.',
    berth: () => 'A berth in your own quota was empty for your whole trip before the chart was even made.',
  },
  key: { you: 'You', from: 'Had a place from the start', got: 'Got in off the list', dropped: 'Dropped from your queue' },
  drawing: {
    train: 'A train with eight berths and one shared berth, after the chart.',
    asked: (from: string, to: string, quota: string, ticket: string) => `You asked for ${from} to ${to} in the ${quota.toLowerCase()} queue and were ${ticket}.`,
    cancelled: (people: string) => `${people} cancelled.`,
    end: (got: string, dropped: string) => `${got} got in off the list, and ${dropped} were dropped.`,
  },
  person: ['person', 'people'] as const,
  /** Read out once something has been set. */
  set: (from: string, to: string, people: string) => `${from} to ${to}, ${people} cancel.`,
  note: 'Indian Railways doesn’t publish how a berth is picked, or whether the list skips a trip that doesn’t fit, so the switch lets you try both. The train and its people are invented.',
}
// train-ticket figure 7: end
// train-ticket: end

// lift: begin
/** The clock that the figures of this essay run on. */
const liftClock = {
  time: 'Time',
  pace: (times: number) => `${times} times real speed`,
  /** The same on two lines. */
  paceShort: (times: number) => `${times} times\nreal speed`,
  /** How far the button Next goes. */
  next: { moment: 'Next moment', minute: 'Next minute', tenSeconds: 'Next ten seconds' },
  /** What is read out at a moment. `when` is "38 seconds", and the other two are "Asha gets" or nothing. */
  say: {
    open: (when: string, floor: number, out: string, into: string) =>
      `${when}. The doors open on ${floor ? `floor ${floor}` : 'the ground floor'}.${out && ` ${out} out.`}${into && ` ${into} in.`}`,
    pass: (when: string, whom: string) => `${when}. The lift goes past ${whom}.`,
    get: (names: string, alone: boolean) => `${names.charAt(0).toUpperCase()}${names.slice(1)} ${alone ? 'gets' : 'get'}`,
  },
}

export const liftFigure1 = {
  ...liftClock,
  title: 'Press the button',
  up: 'Up',
  down: 'Down',
  pressUp: 'Press the up button',
  pressDown: 'Press the down button',
  does: 'If you aren’t going its way',
  rules: { collective: 'It goes past', nearest: 'It stops' },
  you: 'You',
  /** For what is read out: you, and whoever is in the lift already. */
  people: ['you', 'the other passenger'],
  /** On the chart until somebody presses. */
  empty: 'The lift draws its line here',
  first: { pass: (time: string) => `Passes you, ${time}`, open: (time: string) => `Stops, ${time}` },
  /** The same on two lines. */
  passShort: (time: string) => `Passes you,\n${time}`,
  out: (time: string) => `You get out, ${time}`,
  readouts: { you: 'You get there', other: 'The other passenger', after: (time: string) => `after ${time}`, notYet: 'not yet' },
  verdict: {
    start: 'Nobody has pressed yet',
    running: 'On its way',
    passed: 'It went past you',
    stopped: 'It stopped for you',
    same: 'The same second either way',
    down: 'It was going your way',
  },
  caption: {
    start: 'A lift finishes one direction before it starts the other, so whether this one stops for you depends on which button you press.',
    running: 'While the clock runs, the pen draws which floor the lift is on.',
    passed:
      'It went past you with room to spare, because it was going down and you wanted up, and it had you on the seventh floor after 57 seconds.',
    stopped: 'It opened its doors for you after 15 seconds, took you down to the ground first, and had you on the seventh floor after 57 seconds.',
    same: 'When it stopped for you, you got in 23 seconds sooner and got there no sooner, and the other passenger got out 11 seconds later.',
    down: 'You were going the lift’s way, so it stopped for you, and both of you were on the ground after 32 seconds.',
  },
  description: {
    start:
      'A building with floors 0 to 8 and one lift. The lift is on floor 8 with one passenger, who wants the ground. You stand on floor 3. An empty chart beside the building has the same floors and a time axis of 60 seconds.',
    running: 'You have pressed a button on floor 3, and the lift has set off from floor 8. A line on the chart shows which floor it is on at each second.',
    passed:
      'A chart of the lift’s floor against time. It starts on floor 8, goes past you on floor 3 at 12 seconds, reaches the ground, comes back to floor 3 and brings you to floor 7 at 57 seconds.',
    stopped:
      'A chart of the lift’s floor against time. It starts on floor 8, stops for you on floor 3, goes to the ground, and brings you to floor 7 at 57 seconds.',
    same: 'Two lines on a chart of floor against time. One goes past floor 3 to the ground and comes back for you, the other stops on floor 3 first. They meet on floor 7 at 57 seconds.',
    down: 'A chart of the lift’s floor against time. It stops for you on floor 3 and brings you and the other passenger to the ground at 32 seconds.',
  },
  note: 'In this model a stop takes 11 seconds. Up takes you to the seventh floor, and Down to the ground.',
}
// lift figure 2: begin
const threeCallers =
  'A building with floors 0 to 8 and one lift, which starts on floor 4. Asha waits on floor 6, Bilal on 2 and Chitra on 8, and all three want the ground floor. Beside it is a chart of the lift’s floor against time.'

export const liftFigure2 = {
  ...liftClock,
  title: 'Three rules, three callers',
  /** In the order in which they press. */
  names: ['Asha', 'Bilal', 'Chitra'],
  rule: 'Which call comes next',
  rules: { first: 'Oldest', nearest: 'Nearest', collective: 'Next ahead' },
  step: (name: string, wait: string) => `${name}, ${wait}`,
  pass: 'Passes Asha',
  /** The same on two lines. */
  passShort: 'Passes\nAsha',
  /** What is read out at the end of a run. */
  done: (when: string) => `${when}. All three have stepped out.`,
  waits: (name: string) => `${name} waits`,
  verdict: (home: number) => `All down after ${home} seconds`,
  caption: {
    first:
      'Taking the calls in the order they came sends the lift up to Asha, down to Bilal and up again to Chitra, so nobody is down before 78 seconds.',
    nearest: 'With the nearest call first everybody is down after 62 seconds, and for these three callers no rule here is quicker.',
    collective:
      'The lift goes past Asha, who pressed first, because Chitra is waiting further up, and all three are down 16 seconds sooner than with the oldest call first.',
  },
  description: {
    first: `${threeCallers} The lift takes the oldest call first. It stops on floors 6, 2 and 8, and has all three on the ground after 78 seconds.`,
    nearest: `${threeCallers} The lift takes the nearest call first. It stops on floors 6, 8 and 2, and has all three on the ground after 62 seconds.`,
    collective: `${threeCallers} The lift takes the next call ahead of it. It goes past Asha on floor 6 after 6 seconds, stops on floors 8, 6 and 2, and has all three on the ground after 62 seconds.`,
  },
  note: 'Asha pressed first, then Bilal and then Chitra, a second apart. All three are going down to the ground floor.',
}
// lift figure 2: end
// lift figure 3: begin
export const liftFigure3 = {
  ...liftClock,
  title: 'Wait on the eighth floor',
  her: 'Zoya',
  /** On the chart, where the last of the others comes. */
  last: 'The last\nshort trip',
  every: 'A short trip starts every',
  rule: 'Which call comes next',
  rules: { nearest: 'Nearest', collective: 'Next ahead' },
  readouts: { her: 'Zoya waits', others: 'The others wait', unit: 's on average', average: (time: string) => `${time} on average` },
  verdict: {
    steady: 'The lift goes up to Zoya',
    slips: 'Others get in before Zoya',
    stuck: 'Everybody else goes first',
    ahead: 'The lift goes up to Zoya',
  },
  caption: {
    start:
      'Going to the nearest call works while few people ride near the ground, but once one comes every 20 seconds the nearest call isn’t Zoya’s until they stop.',
    steady: (every: number) => `With a short trip every ${every} seconds there is a moment when nobody else is calling, and the lift goes up to Zoya.`,
    slips: (every: number, wait: string) =>
      `With a short trip every ${every} seconds somebody nearer calls before the lift can go up, and Zoya waits ${wait}.`,
    stuck: (every: number, wait: string) =>
      `With a short trip every ${every} seconds there is always a nearer call, so Zoya waits ${wait}, until those trips have stopped.`,
    ahead: (every: number) =>
      `The lift keeps going up while anybody above is waiting, so with a short trip every ${every} seconds Zoya still gets in after 39 seconds.`,
  },
  taken: { nearest: 'the nearest call first', collective: 'the next call ahead of it' },
  description: (every: number, rule: string, wait: string) =>
    `A building with floors 0 to 8 and one lift, which starts on the ground floor. Zoya waits on floor 8 and wants to go down. For ten minutes a short trip starts every ${every} seconds, near the ground. Beside the building is a chart of the lift’s floor against time. The lift takes ${rule}, and Zoya waits ${wait}.`,
  /** What is read out when the reader puts the clock on a minute, or on the second in which Zoya gets in. */
  sayWait: {
    waiting: (when: string) => `${when}. Zoya is still waiting.`,
    open: (when: string) => `${when}. The doors open on floor 8. Zoya gets in.`,
    gone: (when: string) => `${when}. Zoya isn’t waiting any more.`,
  },
  note: 'The short trips go from the ground to floor 2 and from floor 1 to the ground, in turn, for ten minutes.',
}
// lift figure 3: end
// lift figure 4: begin
export const liftFigure4 = {
  ...liftClock,
  title: 'Count what a stop costs',
  you: 'you',
  panel: 'Buttons in the lift',
  floor: (n: number) => `Floor ${n}`,
  speed: 'Speed of the lift',
  unit: (speed: number) => (speed === 1 ? 'metre a second' : 'metres a second'),
  readouts: { trip: 'The whole trip', stop: 'One stop costs', worth: 'Enough to ride', floors: 'floors' },
  verdict: { none: 'No stops, only riding', ride: 'More riding than stopping', stops: 'More stopping than riding' },
  /** `stops` is "Four stops". The seconds are numbers. */
  caption: {
    start:
      'Four stops add 44 seconds to a trip that takes 25 without them, and in the time of one stop the lift could ride five and a half floors.',
    none: (seconds: number) => `Without a stop the lift is on the tenth floor in ${seconds} seconds.`,
    one: (lost: number, direct: number) =>
      `One stop adds ${lost} seconds to a trip that takes ${direct} without it, and most of that goes on the doors.`,
    some: (stops: string, lost: number, direct: number) => `${stops} add ${lost} seconds to a trip that takes ${direct} without them.`,
    speed: (metres: string, seconds: number, usual: number) => `At ${metres} this trip takes ${seconds} seconds, and at 1.5 it takes ${usual}.`,
    'speed-same': (metres: string, seconds: number) => `At ${metres} this trip takes ${seconds} seconds, the same as at 1.5.`,
  },
  stops: ['stop', 'stops'],
  key: 'The same trip without a stop',
  description: (floors: string, seconds: number, direct: number) =>
    `A chart of a lift’s floor against time, on its way from the ground to floor 10 with you inside. ${floors ? `It stops on ${floors} and gets there after ${seconds} seconds. A dashed line for the same trip without a stop gets there after ${direct}.` : `It gets there without a stop after ${seconds} seconds.`} Beside the chart are the buttons in the lift.`,
  descriptionStops: (floors: string, alone: boolean) => `${alone ? 'floor' : 'floors'} ${floors}`,
  note: 'In this model the doors take 8 seconds of every stop, and slowing down and starting again take the rest.',
}
// lift figure 4: end
// lift figure 5: begin
export const liftFigure5 = {
  ...liftClock,
  title: 'Which lift should answer?',
  you: 'You',
  lift: (n: number) => `Lift ${n}`,
  /** Over the strips. */
  reaches: 'Reaches you after',
  strip: (n: number, time: string) => `Lift ${n}, ${time}`,
  unknown: '?',
  /** Under a strip, with a tick or a cross once it is known. */
  guessed: 'Your guess',
  first: 'First',
  panel: (n: number) => `Buttons in lift ${n}`,
  floor: (n: number) => (n ? `Floor ${n}` : 'Ground floor'),
  guess: 'Which one gets to you first?',
  right: (n: number, time: string) => `Yes, lift ${n}, after ${time}.`,
  wrong: (n: number, time: string) => `No, lift ${n} does, after ${time}.`,
  send: 'Send them all',
  back: 'Put them back',
  whose: 'Buttons in',
  whoseSpoken: 'Whose buttons',
  count: 'How many lifts',
  /** Where a lift stands. `stops` is "5 and 8" or nothing. */
  stands: (floor: number, stops: string) => `on ${floor ? `floor ${floor}` : 'the ground floor'}${stops && `, going to ${stops}`}`,
  arrived: 'with you on floor 4',
  readouts: {
    soonest: 'Soonest',
    closest: 'Closest',
    unknown: 'not known yet',
    lift: (n: number) => `lift ${n}`,
    value: (n: number, time: string) => `lift ${n}, ${time}`,
  },
  verdict: {
    start: 'Not sent yet',
    running: 'On their way',
    closest: 'The closest lift wins',
    'not-closest': 'The closest lift loses',
    last: 'The closest lift comes last',
  },
  caption: {
    start: 'Lift 3 is one floor below you and lift 1 is five floors up, but lift 3 has two people to take upstairs before it can turn round.',
    unsent: 'How soon a lift gets to you depends on how far away it is, and on the stops that it has to make first.',
    closest: (n: number, time: string) => `Lift ${n} is the closest, and this time it is also the soonest: its doors open for you after ${time}.`,
    loses: (near: number, where: string, stops: string, soon: number, sooner: string) =>
      `Lift ${near} is ${where} but makes ${stops} first, so lift ${soon} gets to you ${sooner} sooner.`,
  },
  where: { here: 'on your floor', away: (floors: string) => `${floors} away` },
  floors: ['floor', 'floors'],
  stops: ['stop', 'stops'],
  description: (lifts: string, answer: string) =>
    `A building with floors 0 to 9. You wait on floor 4 and want to go down. ${lifts} Beside the building each lift has a strip, as long as the time it takes to get to you. ${answer}`,
  describe: {
    lift: (n: number, stands: string) => `Lift ${n} is ${stands}.`,
    unknown: 'The strips are still empty.',
    answer: (n: number, time: string) => `Lift ${n} gets to you after ${time}.`,
  },
  note: 'In this model each lift comes as if you had called that one alone. A box on its strip is a stop, with its floor.',
}
// lift figure 5: end
// lift figure 6: begin
/** Two settings that figures 6 and 7 have in common. */
const liftSettings = {
  when: 'Time of day',
  times: { morning: 'Morning', lunch: 'Lunch', evening: 'Evening' },
  landing: 'On the landing',
  rules: { collective: 'Up and down buttons', grouped: 'Say your floor' },
}

/** What is read out where Next stops, for a run that has too many moments to go through. `when` is "70 seconds". */
const liftCount = (when: string, waiting: string, inside: string, isAlone = false) => `${when}. ${waiting} waiting, ${inside} in the ${isAlone ? 'lift' : 'lifts'}.`

export const liftFigure6 = {
  ...liftClock,
  ...liftSettings,
  title: 'Say your floor first',
  /** Over the bars, and their names. */
  trip: 'Average trip',
  tripShort: 'average trip',
  bars: { collective: 'Buttons', grouped: 'Say your floor' },
  wait: 'wait',
  ride: 'ride',
  readouts: {
    doors: 'Doors open',
    times: (count: number) => `${count} times`,
    both: 'Wait longer, get there sooner',
    /** With the buttons it is what saying the floor would do. */
    of: { collective: (some: number, all: number) => `${some} of ${all} would`, grouped: (some: number, all: number) => `${some} of ${all}` },
  },
  verdict: {
    'morning-buttons': 'Trips average 75\u00a0seconds',
    'morning-floors': 'Longer wait, shorter trip',
    'lunch-buttons': 'Trips average 74\u00a0seconds',
    'lunch-floors': 'A smaller gain at lunch',
  },
  caption: {
    start: 'Fifteen people wait on the ground floor, and all that two buttons can tell the lifts is that somebody wants to go up.',
    'morning-buttons': 'Eight people got into one lift and wanted seven different floors, so its doors opened nearly all the way up.',
    'morning-floors':
      'When people say their floor, no lift leaves the ground with more than three to visit, and the average trip is 12\u00a0seconds shorter after a wait that’s 4\u00a0seconds longer.',
    'lunch-buttons': 'At lunch people go both ways, so there’s less of a queue on the ground floor to sort out.',
    'lunch-floors':
      'At lunch the doors open 24 times either way, and saying your floor takes 7\u00a0seconds off the average trip, where in the morning it took off 12.',
  },
  description: {
    is: (when: string, rule: string, doors: string, wait: string, trip: string) =>
      `A building with floors 0 to 10 and three lifts, ${when}. Twenty-four people come within a minute. ${rule} The doors open ${doors}, the average wait is ${wait} and the average trip ${trip}.`,
    when: { morning: 'in the morning', lunch: 'at lunch' },
    rule: {
      collective: 'They press an up or a down button, and their floor once they are in.',
      grouped: 'They say their floor on the landing and are told which lift to take.',
    },
  },
  say: liftCount,
  key: 'Where the lift will let somebody out',
  note: 'The same 24 invented people under both rules. A lift is full with eight.',
}
// lift figure 6: end
// lift figure 7: begin
export const liftFigure7 = {
  ...liftClock,
  ...liftSettings,
  title: 'Run the building',
  crowd: 'People a minute',
  /** The same on two lines, beside the axis. */
  crowdShort: 'People\na minute',
  crowdAt: (people: number) => `${people} people a minute`,
  curve: 'Average wait',
  more: (people: number) => `+${people}`,
  /** Which of the four settings is open. */
  part: 'What to change',
  parts: { lifts: 'Lifts', when: 'Time of day', rule: 'On the landing', park: 'Empty lifts' },
  lifts: 'Number of lifts',
  park: 'An empty lift waits',
  parks: { stay: 'Where it is', ground: 'On the ground', middle: 'On floor 5' },
  readouts: { average: 'Average wait', longest: 'Longest wait' },
  verdict: { 'keeps-up': 'The lifts keep up', slow: 'The lifts are slow to come', swamped: 'The lifts can’t keep up' },
  /** For a building with one lift. */
  verdictAlone: { 'keeps-up': 'The lift keeps up', slow: 'The lift is slow to come', swamped: 'The lift can’t keep up' },
  caption: {
    start:
      'On a morning when 8 people come every minute, three lifts keep the average wait to 16\u00a0seconds, and the line shows how suddenly that ends.',
    'keeps-up': (crowd: string, lifts: string, wait: string) => `With ${crowd} and ${lifts}, the average wait is ${wait}.`,
    slow: (crowd: string, lifts: string, wait: string, longest: string) =>
      `With ${crowd} and ${lifts}, the average wait is ${wait} and the longest ${longest}.`,
    swamped: (crowd: string, lifts: string, left: number) => `With ${crowd}, ${lifts} can’t keep up, and after 20 minutes ${left} people are still waiting.`,
    changed: (what: string, from: string, to: string) => `${what}, the average wait goes from ${from} to ${to}.`,
    same: (what: string, wait: string) => `${what}, the average wait stays at ${wait}.`,
  },
  what: {
    lifts: (lifts: string) => `With ${lifts}`,
    when: { morning: 'In the morning', lunch: 'At lunch', evening: 'In the evening' },
    rule: { collective: 'With two buttons on the landing', grouped: 'When people say their floor first' },
    park: {
      stay: 'When an empty lift stays where it is',
      ground: 'When an empty lift goes back to the ground',
      middle: 'When an empty lift goes to the fifth floor',
    },
  },
  count: ['one lift', 'two lifts', 'three lifts', 'four lifts'],
  description: {
    is: (lifts: string, when: string, crowd: string, rule: string, park: string, wait: string) =>
      `A building with floors 0 to 10 and ${lifts}, ${when}, with ${crowd} for 20 minutes. ${rule} ${park} Beside it a line shows the average wait for 2 to 16 people a minute. Here it is ${wait}.`,
    when: { morning: 'in the morning', lunch: 'at lunch', evening: 'in the evening' },
    rule: { collective: 'People press an up or a down button.', grouped: 'People say their floor on the landing.' },
    park: {
      stay: 'An empty lift stays where it is.',
      ground: 'An empty lift goes back to the ground.',
      middle: 'An empty lift goes to the fifth floor.',
    },
  },
  say: liftCount,
  /** The dashed line. */
  key: 'Average wait before the last change of a setting',
  note: 'An invented crowd, the same every time. Where the lifts can’t keep up, a run longer than these 20 minutes gives longer waits.',
}
// lift figure 7: end
// lift: end
