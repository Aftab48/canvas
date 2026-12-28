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
  'phone-ring': 'A ringing phone, and beside it the same call on three small phones: on the whole screen, as a banner and as one line in a list',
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
// upi-payment: end

// phone-location: begin
// phone-location: end

// blood-donor: begin
// blood-donor: end

// phone-ring: begin
/** What the phone is doing, in figures 1 and 6. */
const phoneStates = { locked: 'Locked', 'in-use': 'In use', dnd: 'Do Not Disturb', saver: 'Battery Saver' }

/** The day Android's pages and code were read, for the notes. tests/ring/essay.test.ts holds it to the library's date. */
const androidReadOn = '25 December 2026'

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
// phone-ring figure 2: begin
// phone-ring figure 2: end
// phone-ring figure 3: begin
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
    'thread-rang': 'No new call so soon',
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
// phone-ring figure 3: end
// phone-ring figure 4: begin
// phone-ring figure 4: end
// phone-ring figure 5: begin
// phone-ring figure 5: end
// phone-ring figure 6: begin
// phone-ring figure 6: end
// phone-ring: end
