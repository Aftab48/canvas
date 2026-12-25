# The figure kit

Every figure on this site is assembled from this folder, so all of them reset, announce themselves, answer the keyboard and shrink to a phone in the same way. `docs/DESIGN.md` says how things look and why. This page says how to build with them.

To see all of it working, run `npm run dev:lab` and open `/lab/kit`. Its figures are in `app/lab/kit/figures/`, and each one shows a different part of the kit in use.

## Building a figure, step by step

1. Create `content/<slug>/figures/<n>-<kebab-title>.tsx`. The first line is `'use client'`, there is one default export, and it takes no props. The folder and the number have to match the figure's id, `<slug>/<n>`, because the build finds a figure's code by its file name.
2. Put its words in `strings/en.ts`, in one `export const <slugInCamelCase>Figure<n> = { ... }` that starts at the beginning of a line. Import that export by name. Never import the whole file: every figure's words would come with it.
3. Register it with one line in `content/loaders.ts`: `'<slug>/<n>': () => import('./<slug>/figures/<n>-<kebab-title>'),` with the path written out in full.
4. Place it in the essay's MDX with `<Fig n={3} />`.
5. Look at it alone at `/lab/figure/<slug>/<n>`, at 360, 760 and 1280 px, in both themes.
6. Write its end-to-end test (see "Testing a figure" below).
7. Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build:lab`, which prints the figure's size, then `npm run e2e` and `npm run budgets`.

## A complete example

This is `app/lab/kit/figures/8-fill-the-jar.tsx`, letter for letter (a unit test compares the two). Its words are `kitExample` in `strings/en.ts`.

```tsx
'use client'

import { useReducer } from 'react'
import { Callout } from '@/kit/Callout'
import { Dimension } from '@/kit/Dimension'
import { Figure } from '@/kit/Figure'
import { fmt, percent } from '@/kit/format'
import type { Layout } from '@/kit/geometry'
import { Handle } from '@/kit/Handle'
import { Readout } from '@/kit/Readout'
import { Stage } from '@/kit/Stage'
import { kitExample as words } from '@/strings/en'

interface State {
  /** Per cent of the jar's height. */
  level: number
  /** False at rest, when the caption makes the whole point for a reader who never touches the figure. */
  touched: boolean
}

type Action = { type: 'fill'; level: number } | { type: 'reset' }

const START: State = { level: 40, touched: false }

const reduce = (_: State, action: Action): State =>
  action.type === 'reset' ? START : { level: action.level, touched: true }

/** The jar in each drawing. State never holds drawing units, or it would change its meaning at 700 px. */
const jars: Record<Layout['name'], { left: number; right: number; brim: number; floor: number }> = {
  wide: { left: 240, right: 440, brim: 60, floor: 340 },
  narrow: { left: 110, right: 250, brim: 48, floor: 262 },
}

export default function FillTheJar() {
  const [{ level, touched }, dispatch] = useReducer(reduce, START)
  const state = level === 100 ? 'full' : level === 0 ? 'empty' : 'room'
  const caption = !touched ? words.caption.start : state === 'full' ? words.caption.full : words.caption.room(100 - level)

  return (
    <Figure
      number={8}
      title={words.title}
      caption={caption}
      captionRoom={[words.caption.start]}
      description={words.description}
      onReset={() => dispatch({ type: 'reset' })}
      readouts={
        <>
          <Readout value={words.verdict[state]} tone={state === 'full' ? 'pass' : undefined} />
          <Readout label={words.readouts.level} value={percent(level, 100)} />
        </>
      }
      keyItems={words.key.map((text, i) => ({ mark: i + 1, text }))}
      keyWhen="narrow"
    >
      <Stage
        wide={{ height: 400 }}
        narrow={{ height: 300 }}
        art={({ name }) => {
          const { left, right, brim, floor } = jars[name]
          const water = fmt(floor - ((floor - brim) * level) / 100)
          return (
            <>
              <path d={`M${left} ${brim}V${floor}H${right}V${brim}`} />
              <path className="line-detail" d={`M${left} ${water}H${right}`} />
            </>
          )
        }}
        marks={({ name }) => {
          const { left, right, brim, floor } = jars[name]
          const water = fmt(floor - ((floor - brim) * level) / 100)
          const isWide = name === 'wide'
          return (
            <>
              <Dimension from={{ x: left - 40, y: floor }} to={{ x: left - 40, y: water }}>
                {percent(level, 100)}
              </Dimension>
              <Callout
                n={1}
                at={isWide ? { x: 650, y: 100 } : { x: 310, y: 88 }}
                to={{ x: right, y: brim }}
                name={words.key[0]}
              />
              <Callout n={2} at={isWide ? { x: 650, y: 200 } : { x: 310, y: 170 }} to={{ x: right + 13, y: water }} name={words.key[1]} />
              <Handle
                name={words.handle}
                value={words.handleAt(level)}
                at={{ x: right, y: water }}
                move={{ kind: 'line', axis: 'y', step: (floor - brim) / 100, from: floor, to: brim, snap: true }}
                onMove={({ y }) => dispatch({ type: 'fill', level: Math.round(((floor - y) / (floor - brim)) * 100) })}
              />
            </>
          )
        }}
      />
    </Figure>
  )
}
```

What to notice in it:

- **State is kept in the world's own units**, here per cent. Drawing units appear only inside `art` and `marks`, which turn state into a place and a handle's place back into state. The window can cross 700 px at any moment, and a coordinate that was right in one drawing means nothing in the other.
- **`art` is SVG and `marks` is everything over it.** Both get the layout they are drawing for. Read `layout.name` to pick coordinates.
- **The handle doesn't move itself.** It reports where the reader wants it, the reducer decides, and it is drawn at `at`.
- The names are written once, in the callouts, and the kit prints them only in the wide drawing. In the narrow one the key has them.
- Every number that reaches the markup went through `fmt()` or a formatter.

## The rules

**The first render is the same everywhere.** The server draws a figure, and later the browser has to draw exactly the same thing before React takes over. So nothing in a render may read `window`, `document`, the clock or `Math.random()`. Read the browser in effects and handlers. Work out coordinates from whole numbers and round them with `fmt()`, because two engines can disagree about the last digit of a sine.

**No `useId`, and no context from outside.** Each figure is its own React root in the built site. For an id call `figureId(number, 'hatch', layout.name)`. Leave the layout out only for something that isn't on the stage. Both layouts are in the server's HTML, and an id used twice breaks clip paths, patterns and radio groups without any error message.

**No words in components.** Everything a reader can see or hear comes from `strings/en.ts`, with curly quotes and apostrophes.

**No raw styles.** Colours, type sizes and durations come from `styles/tokens.css`, through the classes below. The lint stops the build otherwise.

**Yellow means the reader's hand.** At rest it is on what can be dragged, and on slider and switch thumbs. After an action it is also on what that action changed, and on at most one thing that followed from it. Reset clears it. Never use it for an axis, an area on a map or a bar that only counts. Keep a field in your state, such as `last` or `touched`, that is empty at rest.

**Dashes have two meanings, and that is the limit.** `line-past` (4 3) is for what was there, is hidden, was never reached, or isn't in play now. `line-route` (10 3 2 3) is the way something travels. Nothing else is dashed.

**Colour is never the only sign.** `fault` goes with hatching and a cross, `pass` with a tick, and a third kind of thing with a pattern, a letter or its place.

**Nothing moves by itself.** Motion starts with the reader's action or the Play button. Use `Route`, `useSettled`, `useClock` or the Stepper, which stop off screen or behind another tab, and obey reduced motion. Never call `setInterval` or write a CSS animation.

## Stage

```tsx
<Stage wide={{ height: 420 }} narrow={{ height: 308 }} art={(layout) => ...} marks={(layout) => ...} onTap={(point, layout) => ...} />
```

| Prop | What it is |
| --- | --- |
| `wide`, `narrow` | `{ height, width? }` in drawing units. The width is 880 for wide and 360 for narrow unless you give another. A narrow drawing is at least 300 tall |
| `art(layout)` | The SVG: shapes, lines, hatching, the shared objects |
| `marks(layout)` | What lies over the SVG and keeps its size in pixels: labels, callouts, dimension lines, scales, routes, ticks, handles, buttons on the drawing |
| `onTap(point, layout)` | A tap on the drawing, in drawing units. It never stops a swipe from scrolling. Give a tap only what a handle or a button can do too, because a keyboard can't tap |

`layout` is `{ name, width, height, px }`. `px` is how many CSS pixels one unit takes in the smallest window that shows this layout: 1 for narrow and 0.70 for wide.

`art` and `marks` are called as plain functions, so don't use a hook directly inside them. Write a component if you need one. And don't hang one ref of your own on something in a drawing: for a moment while the figure wakes up both drawings are there, and the hidden one empties the ref when it goes.

What each layout has to survive:

- The wide drawing is shown at 880 px only from a window of 1100 px. From 700 to 1099 px it is 620 px wide, where a unit is 0.70 px and a 13 px label takes 1.4 times as many units. Check it there.
- The narrow drawing grows to 480 px and then stands in the middle of its paper.
- A handle's middle stays 22 px inside the stage: 22 units when narrow, 31 when wide. The development server warns in the console when a handle can go further. Two handles in neighbouring rows are at least 52 units apart when narrow and 64 when wide.
- Strokes, labels, balloons, marks and touch areas keep their pixel size at every scale. Everything else grows with the drawing.

Paint order is the order you write things in, first at the bottom, and all of `marks` is above all of `art`. For lines that have to go over a mark, put SVG in `<Over>` inside `marks`.

Speed: a drag redraws the figure at every step, so keep a drawing to tens of elements. Many squares or dots are one path. A part that never changes can be a constant outside the component, and React then skips it.

## Figure

`<Figure>` is the frame: title line, stage, controls, readouts, caption and key.

| Prop | What it is |
| --- | --- |
| `number`, `title` | "Figure 3" and the title, which is an invitation: "Scratch the code" |
| `caption` | One sentence about what just happened. At rest it makes the figure's whole point |
| `description` | Two to five sentences on the figure at rest, for a reader who can't see it. It is the accessible name of the drawing |
| `onReset` | Put the exact default state back. The kit then focuses the first control the reader can use, without any settling. The page scrolls to that control after a key and stays still after a tap |
| children | The `<Stage>` |
| `controls`, `readouts` | The two groups under the stage |
| `captionRoom` | The one or two longest captions the figure can have. Their height is kept, so nothing below moves |
| `keyItems` | `{ mark, text, when?, gone? }[]`. `mark` is a number, a pair such as `[1, 4]` for a row of balloons, or a small drawing. `when: 'narrow'` hides a line from 700 px, and `gone` makes it invisible while its part is off the drawing |
| `keyWhen="narrow"` | Hides the whole key from 700 px, for a figure whose wide drawing names its parts |
| `note` | One plain line under the key: what the figure rests on, or leaves out |
| `resetLabel` | "Reset" if left out |
| `say`, `sayKey`, `sayCaption` | See "What a screen reader hears" |
| `bare`, `id` | For a figure outside an essay: no rules, no number, no title line, and Reset as a plain button at the end. The title becomes its accessible name |
| `ref` | The figure's element, for `useClock` and `useOnScreen` |

There is no `needs-js` to add: the kit puts it on the controls, on Reset, and on the part of a handle that takes the finger. With JavaScript off the drawing, the readouts, the caption and the key are all still there, so check that the default state explains itself.

### What a screen reader hears

Each figure has one live region. Once the reader has been still for half a second, and never during a drag, it reads out in this order: your `say` if it is a new sentence, the step of a Stepper, the verdict, every readout that changed, and with `sayCaption` the caption if its sentence is a new one. You get all of that without writing anything. It never speaks about the first state.

- `say` is for what the numbers don't tell, for example "A positive." when the reader picks a group and the verdict may stay the same. A verdict or a readout that `say` contains already is not read twice.
- Change `sayKey` (a counter will do) to have the same words read again, after a button that can be pressed twice.
- Give a Readout `spoken="4 metres"` when it prints a unit as a symbol.

## Handle

`<Handle>` is anything the reader drags, and the only thing that keeps a finger from scrolling the page.

```tsx
<Handle name="Lens" value="2, your app and its bank" at={point} move={{ kind: 'stops', stops }} onMove={(target, how) => ...} />
```

| Prop | What it is |
| --- | --- |
| `name` | A noun without an article: "Coin", "Satellite A" |
| `value` | Where it is, in words with units written out. A screen reader says it after every move |
| `at` | Where your state puts it, in drawing units |
| `move` | How it may move, one of the three below |
| `onMove(target, how)` | Where the reader wants it, inside its limits already |
| `onKey(event)` | For keys that mean something else here. Return a point to go there, `null` to do nothing, or `undefined` for the usual keys |
| children | What it looks like: a small SVG around 0,0 in pixels, usually a `<Mark>`, or `<Disc>` with a glyph in it. A plain yellow disc if left out. Pass `{null}` when `art` draws it |
| `look` | The size of what it looks like, so that the focus ring fits: `{ width, height, dx?, dy?, units?, square? }`. In pixels, or drawing units with `units`. 24 by 24 if left out |
| `touch` | What a finger can hold, if that is larger than the look or stands somewhere else. Never under 44 px |
| `home` | The default place. A dashed outline stays there once the handle has moved |
| `catches` | A rectangle of the drawing in which a mouse press, a sideways rub or a tap brings the handle to the pointer. An upward swipe still scrolls |
| `order` | A higher number is painted on top. For "last touched on top". Tab order doesn't change |
| `className` | `print` for a handle that lies on a printed plate |

The three ways to move:

- `{ kind: 'free', step, bounds: { x: [from, to], y: [from, to] }, snap? }`. An arrow key moves it by `step`, and ten steps with Shift. With `snap` it keeps to multiples of the step, counted from the bounds.
- `{ kind: 'line', axis: 'x' | 'y', step, from, to, snap? }`. Along one axis. Home goes to `from` and End to `to`.
- `{ kind: 'stops', stops, up? }`. Between set places, in the order given. It follows the finger, reports the nearest place on every move, and settles when it is let go. Right and Down go on. `up: 'next'` turns Up and Down round, for a handle that climbs the page as it goes on.

`how` is `{ phase, by, path, stop, loose }`. A drag sends `start`, any number of `move`, and `end`. A key press is a single call with `by: 'key'` and `phase: 'end'`. A tap is a `start` and an `end` at the same point. So a reducer that begins a new stroke does it on `how.phase === 'start' || how.by === 'key'`. `path` holds every point that a fast pointer passed, and for a key the two ends. `stop` is the number of the place in `stops`, and `loose` is where the finger really is, if something of yours has to follow it.

## Under the stage

Put the control that gives the first result first. The verdict is the first readout. A slider prints its own value, so don't give the same number a readout as well.

| Component | Props |
| --- | --- |
| `Slider` | `label`, `value`, `min`, `max`, `step?`, `onChange(value)`, `format?(value)` for the printed text, `spoken?(value)`, `unit?`, `ticks?` (the number of spaces between ticks), `snap?` (values that hold a pointer, never a key), `name?` |
| `Stepper` | `count`, `step` (from 1), `onStep(step)`, `before?` (words for step 0, "17 steps", which also allows step 0), `reach?` (the last step that can be reached), `onPlay?(playing)`. Play goes on every 1.5 s and stops at the end, off screen, at Reset, and when you change the step yourself |
| `Choice` | `label`, `options` (`{ value, text, label?, disabled? }`, two to five), `value` (or `null`), `onChange(value)`, `help?` (keeps its height when it is empty), `name?` (needed when the label changes) |
| `Switch` | `label` (can start with a `<Balloon>`), `on`, `onChange(on)`. Named by the thing, or by a statement that is true when it is on |
| `Readout` | `label?`, `value`, `unit?`, `tone?` (`'pass'` or `'fault'`), `mark?`, `spoken?`. Without a label it is the figure's verdict. A tone brings its tick or cross with it |
| `TextField` | `label`, `value`, `onChange(text, composing)`, `hint?`, `error?`, `maxLength?`, `inputMode?`, `name?`. While `composing` is true, store the text as it comes and clean it afterwards |

A plain button is `<button type="button">`. The stylesheet does the rest, `disabled` included. The kit has no select.

Three classes arrange them. `control-columns` gives two columns where there is room (from 1100 px) and one elsewhere. `switches` stacks switches without gaps, in the same columns. `control-pair` sets two choices side by side, two thirds and one third wide; keep both labels short enough for one line, or the rows no longer stand level.

## Marks on the drawing

These go in `marks`. Places are drawing units, and `dx` and `dy` move a thing off its place in pixels.

| Component | What it draws |
| --- | --- |
| `Label` | Words, 13 px. `at`, `anchor?` (`start`, `middle`, `end`), `dx?`, `dy?`, `soft?` for a name beside its value or a number on a scale, `strong?` for weight 600, `bare?` for no paper behind the words, `wrap?` in units. `\n` starts a new line. It can hold a `<Balloon>` |
| `Callout` | A numbered pointer. `<Callout n at to? name? wrap? area? casing? plate? />` has its balloon at a fixed place, and the leader runs level or upright and then at 45 degrees. `<Callout n to offset={[24, -24]} gap? area? />` stands beside a target that moves and changes side at the stage's edge. `area` ends the leader in a dot; without it, end the leader at the edge of the object |
| `Dimension` | How long something is. `from`, `to`, the value as text, `reach?` for a line that starts at a point with a mark of its own, `beyond?` for the end where the value goes if it doesn't fit. The arrows flip outside by themselves |
| `Scale` | A line with ticks and numbers. `from`, `to`, `min`, `max`, `ticks`, `format?`, `line?` (`'object'` when a handle rides on it), `before?` for numbers above it or to its left |
| `Route` | A line something travels along, with an arrowhead. `points`, `line?`, `heads?`, and the token as its child. Below |
| `Tick`, `Cross` | `at`, `size?` (10 on or beside an object, 12 standing alone, 24 across an area), `casing?` over print or on hatching, where one arm would be lost among the lines. Without `at` they stand in a line of text |
| `Arrowhead` | `at` its point, `from` the direction it comes from |
| `Mark` | Your own small symbol around 0,0 that keeps its size: `at`, `width`, `height`, `turn?`. With `units` it grows with the drawing. Without `at` it can stand in the key |
| `Disc` | The yellow disc of a handle, with a glyph as its child |
| `Spot` | A native button or radio button over a part of the drawing: `x`, `y`, `width`, `height` in units, never under 44 px. It is transparent, so draw the part in `art` |
| `Over` | SVG in drawing units over the marks before it |

`Balloon` is the number on its own. An essay's MDX can print one in a sentence with `import { Balloon } from '@/kit/Balloon'` and `<Balloon n={1} />`. Do that only if both drawings show that balloon.

These go in `art`:

- `<Hatch name="lost" kind="fault">` round the shapes it fills. `fault` always comes with a `<Cross>`. `plain` leans the other way and means a second material, never with a cross; `ink` marks something under attack. `close` is for shapes under 16 px across. The name has to be the only one in the figure. In a scaled group, also give it that group's `scale`.
- `dotsPath(points)` in a `<path className="dots">` for many dots. They are 5 px across, or a smaller size with `style={vars({ '--dot': 'var(--dot-1)' })}` (2.5, 3 and 4 px).
- The objects in `kit/objects/`: `Phone` (with `phoneScreen(width)` for a clip path), `Envelope`, `Padlock`, `SoundArcs`, `Sticker` with `darkPath`, and `breakStrokes`, a glyph for a handle. Most take `way`, one of `subject`, `context`, `past` and `live`.

Classes for your own shapes:

| Class | Draws |
| --- | --- |
| none | Object line, 1.5 px |
| `line-detail` | 1 px ink |
| `line-context` | 1 px, softer. In the scene and not in play |
| `line-past` | Dashed |
| `line-route` | Chain line |
| `solid` | Filled with the page colour, so that it hides what is behind |
| `live` | Yellow fill. Lines and words on it take `on-signal` |
| `pass`, `fault` | The two verdict colours, for a line |
| `casing` | The same path drawn first, wider, in the plate's colour, under a line that crosses print |
| `print` | On a group or a mark: keeps the paper theme's colours, for a printed thing |
| `dark` | Solid ink with no outline: the dark squares of a print |

## Motion

| Hook or part | Use it for |
| --- | --- |
| `Route` | A token that travels one hop. Give it a new `run` value and it goes from the start to `progress` in `--t-travel`, then calls `onArrive('arrived')`. It calls `onArrive('cut')` if the figure leaves the screen first. With reduced motion the line is drawn from end to end and the token stands where it would have stopped, at once |
| `useClock(figure, onTick, onEnd?)` | A replay. `figure` is the ref you gave `<Figure>`. `start(length, from?)` and `stop()`, with a tick every frame. The length comes from data or from `tokenMs('--t-travel')`. It stops off screen and says so with `onEnd('left')`. With reduced motion there is one tick, at the end. To move a token with it, give `Route` a `driver` ref and call that in `onTick`, which saves drawing the whole figure sixty times a second |
| `useSettled({ x, y }, now?)` | Numbers that go to a new value over `--t-move`. Draw with what it returns, and compute with your state. It goes there at once during a drag, for a key on a free handle, at Reset, and when `now` is true |
| `useReducedMotion()`, `useOnScreen(ref)` | Rarely needed, because everything above asks for itself |

## Numbers and words

`kit/format.ts` has the only formatters a figure may use: `fmt`, `thousands`, `percent`, `plural`, `count` (a word up to nine, for the start of a sentence), `list`, `rupees` (takes paise), `length` (metres), `duration` (milliseconds) and `clock` (minutes after midnight). The last four that carry a unit take a flag for the spoken form. None of them uses `Intl`, whose output can differ between Node and a browser.

A unit follows its number after a no-break space, `\u00a0`, which the formatters write. In a readout the unit then gets its lighter weight by itself. Per cent and degree signs close up.

## Outside the figures

`Term` and `Sources` belong to the page and not to a figure. In MDX, `<Term definition="a number from 0 to 255">byte</Term>` opens on a tap or on focus, in the margin from 1100 px and in the line below that. With JavaScript off the definition shows in brackets. `<Sources sources={meta.sources} checked={meta.factsChecked} />` is the list that ends an essay.

## Testing a figure

Import `test` and `expect` from `e2e/test.ts`, which fails a test on any console error. Then:

- Wait for `[data-figure="<slug>/<n>"][data-live="true"]` before you touch anything.
- Find a handle with `page.getByRole('slider', { name: 'Coin', exact: true })` and read its `aria-valuetext`. Its place in drawing units is in `--x` and `--y` on its parent element.
- Move it with `press('ArrowRight')`, or with the mouse from the middle of its box.
- After a mouse release, read places with `expect.poll`: a browser reports the release a moment later.
- Make the figure's main gesture, then expect the verdict: `figure.locator('.verdict')`.

`e2e/kit.spec.ts` tests the kit's own promises, so a figure's test needn't repeat them.

## Checklist

A figure is finished when all of this is true.

- [ ] The default state already shows something true, and the caption at rest says it. With JavaScript off it still makes sense.
- [ ] The first gesture gives a result, and the title invites it.
- [ ] Both drawings are done by hand and checked at 360, 620 (a window of 760) and 880 px, in both themes. No label touches another, or leaves the stage.
- [ ] At rest only what can be grabbed is yellow, and Reset clears the rest.
- [ ] Every failure has its cross or its hatching, and every colour a second sign.
- [ ] Tab goes through the handles and controls in the order they matter, and arrows do everything a drag does.
- [ ] A drag changes the drawing and the readouts while the finger moves.
- [ ] Handles stay 22 px inside the stage, and the development console is quiet.
- [ ] `captionRoom` holds the longest caption, so the page doesn't jump.
- [ ] The words come from `strings/en.ts`, a value that is spoken has its units written out, and the description fits the default state.
- [ ] It has one end-to-end test of its main gesture and verdict, and it is within 40 kB.
