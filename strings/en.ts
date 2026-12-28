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
  'blood-donor': 'A map with a circle round a hospital in a city, and three people picked out in yellow among hundreds of dots',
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
// phone-ring: end
