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

A drawing that several figures of an essay share goes in a file of its own beside them, such as `figures/map.tsx`. It has no number, so the build doesn't take it for a figure. Pure logic belongs in `lib/`.

Every component is imported from the file with its name, as in `@/kit/Stage`. The small parts live with a larger one:

| From | You get |
| --- | --- |
| `@/kit/Stage` | `Stage`, `Spot`, `Over` |
| `@/kit/Mark` | `Mark`, `Disc`, `Tick`, `Cross`, `Arrowhead` |
| `@/kit/geometry` | The types `Point`, `Rect`, `Layout` and `Move`, and `nearest`, `along`, `clamp`, `snapTo`, `pathOf`, `dotsPath`, `isOnStage` and `degrees` |
| `@/kit/motion` | `useClock`, `useSettled`, `useReducedMotion`, `useOnScreen`, `tokenMs` |
| `@/kit/format` | The formatters |
| `@/kit/ids`, `@/kit/style` | `figureId`, and `vars` for a style with custom properties in it |
| `@/kit/objects/<Name>` | The shared objects |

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
- Every number that `art` writes into a path went through `fmt()`, and every number a reader sees through a formatter.

## The rules

**The first render is the same everywhere.** The server draws a figure, and later the browser has to draw exactly the same thing before React takes over. So nothing in a render may read `window`, `document`, the clock or `Math.random()`. Read the browser in effects and handlers. Work out coordinates from whole numbers, and round with `fmt()` whatever you write into SVG yourself, because two engines can disagree about the last digit of a sine. The kit rounds every place that you hand to its own parts.

**No `useId`, and no context from outside.** Each figure is its own React root in the built site. For an id call `figureId(number, 'hatch', layout.name)`. Leave the layout out only for something that isn't on the stage. Both layouts are in the server's HTML, and an id used twice breaks clip paths, patterns and radio groups without any error message.

**No words in components.** Everything a reader can see or hear comes from `strings/en.ts`, with curly quotes and apostrophes.

**No raw styles.** Colours, type sizes and durations come from `styles/tokens.css`, through the classes below. The lint stops the build otherwise. If no class fits, write the one-off in the figure with tokens, as in `style={vars({ strokeWidth: 'var(--line-ring)' })}`. The second time somebody needs it, it becomes a class in `styles/figure.css`.

**Yellow means the reader's hand.** At rest it is on what can be dragged, and on slider and switch thumbs. After an action it is also on what that action changed, and on at most one thing that followed from it. Reset clears it. Never use it for an axis, an area on a map or a bar that only counts. Keep a field in your state, such as `last` or `touched`, that is empty at rest.

**Dashes have two meanings, and that is the limit.** `line-past` (4 3) is for what was there, is hidden, was never reached, or isn't in play now. `line-route` (10 3 2 3) is the way something travels. Nothing else is dashed.

**Colour is never the only sign.** `fault` goes with hatching and a cross, `pass` with a tick, and a third kind of thing with a pattern, a letter or its place.

**Nothing changes by itself.** The kit prints a figure once and lets its handle nudge, and neither changes the state. Everything else starts with the reader's action or the Play button. Use `Route`, `useSettled`, `useClock` or the Stepper, which stop off screen or behind another tab, and obey reduced motion. Never call `setInterval` or write a CSS animation.

## Stage

```tsx
<Stage wide={{ height: 420 }} narrow={{ height: 308 }} art={(layout) => ...} marks={(layout) => ...} onTap={(point, layout) => ...} />
```

| Prop | What it is |
| --- | --- |
| `wide`, `narrow` | `{ height, width? }` in drawing units. The width is 880 for wide and 360 for narrow unless you give another. It changes the scale of the drawing and not its size on the page: a wide stage of 620 units is meant for a `bare` figure, which is 620 px wide. A narrow drawing is at least 300 tall |
| `art(layout)` | The SVG: shapes, lines, hatching, the shared objects |
| `marks(layout)` | What lies over the SVG and keeps its size in pixels: labels, callouts, dimension lines, scales, routes, ticks, handles, buttons on the drawing |
| `print` | What is printed here, for a drawing of which one action changes everything at once: a code at another level. When the value changes, the new drawing comes up over the old one, and what both have is seen to stay. Not under a finger, where the change is simply there |
| `onTap(point, layout)` | A tap on the drawing, in drawing units. It never stops a swipe from scrolling. Give a tap only what a handle or a button can do too, because a keyboard can't tap |

`layout` is `{ name, width, height, px }`. `px` is how many CSS pixels one unit takes in the smallest window that shows this layout: 1 for narrow and 0.70 for wide.

`art` and `marks` are called as plain functions, so don't use a hook directly inside them. Write a component if you need one. And don't hang one ref of your own on something in a drawing: for a moment while the figure wakes up both drawings are there, and the hidden one empties the ref when it goes.

What each layout has to survive:

- The wide drawing is shown at 880 px only from a window of 1100 px. From 700 to 1099 px it is 620 px wide, where a unit is 0.70 px and a 13 px label takes 1.4 times as many units. Check it there.
- The narrow drawing grows to 480 px and then stands in the middle of its paper.
- The middle of a handle's touch area stays 22 px inside the stage: 22 units when narrow, 31 when wide. A handle that looks larger than 31 px keeps its focus ring inside too, and the kit works out from its `look` how much room that takes. A `free` handle without `bounds` keeps to all of this by itself. For one with bounds or stops of its own, the development server warns in the console when it can go too far, and gives the numbers that fit. Two handles in neighbouring rows are at least 52 units apart when narrow and 64 when wide.
- Strokes, labels, balloons, marks and touch areas keep their pixel size at every scale. Everything else grows with the drawing.

Paint order is the order you write things in, first at the bottom, and all of `marks` is above all of `art`. For lines that have to go over a mark, put SVG in `<Over>` inside `marks`. For a mark that has to go under the art, such as the radius of a circle full of dots, give it `className="under-art"`: a `Dimension`, a `Label`, a `Mark`, an `Arrowhead` or an `Over` takes it. Whatever is filled in `art` hides it, a `solid` shape too. The same five take `className="on-top"`, for a mark that crosses the others on its way and can't be written last because of the order of Tab.

Speed: a drag redraws the figure at every step, so keep a drawing to tens of elements. Many squares or dots are one path. A part that never changes can be a constant outside the component, and React then skips it.

## Figure

`<Figure>` is the frame: title line, stage, controls, readouts, caption and key.

| Prop | What it is |
| --- | --- |
| `number`, `title` | "Figure 3" and the title, which is an invitation: "Scratch the code" |
| `caption` | One sentence about what just happened. At rest it makes the figure's whole point |
| `description` | Two to five sentences on the figure at rest, for a reader who can't see it. It is the accessible name of the drawing. It may follow the state, and should where the drawing holds facts that neither the caption nor a readout repeats, such as what a card on the stage says |
| `onReset` | Put the exact default state back. The kit then focuses the first control the reader can use, without any settling. The page scrolls to that control after a key and stays still after a tap |
| children | The `<Stage>` |
| `controls`, `readouts` | The two groups under the stage |
| `captionRoom` | The one or two longest captions the figure can have. Their height is kept, so a new caption moves nothing. The lines above it have a `room` of their own, below |
| `keyItems` | `{ mark, text, when?, gone?, room? }[]`. `mark` is a number, a pair such as `[1, 4]` for a row of balloons, or a small drawing. `when: 'narrow'` hides a line from 700 px, and `gone` makes it invisible while its part is off the drawing. Where a line's mark or words change with the state, give `room: { mark, text }`, the form that takes the most room, and the key keeps its height |
| `keyWhen="narrow"` | Hides the whole key from 700 px, for a figure whose wide drawing names its parts |
| `note` | One plain line under the key: what the figure rests on, or leaves out |
| `resetLabel` | "Reset" if left out |
| `say`, `sayKey`, `sayCaption`, `hold` | See "What a screen reader hears" |
| `bare`, `id` | For a figure outside an essay: no rules, no number, no title line, and Reset as a plain button at the end. The title becomes its accessible name. From 1100 px its stage takes the 620 px of the prose column, and the controls, the readouts and Reset stand in the margin beside it, so give the wide drawing a width of 620. Below that the caption stands straight under the drawing, ahead of the controls and readouts, and from 700 px Reset stands at the right-hand end of their row |
| `ref` | The figure's element, for `useClock` and `useOnScreen` |

There is no `needs-js` to add: the kit puts it on the controls, on Reset, and on the part of a handle that takes the finger. With JavaScript off the drawing, the readouts, the caption and the key are all still there, so check that the default state explains itself.

### What a screen reader hears

Each figure has one live region. Once the reader has been still for half a second, and never during a drag, it reads out in this order: your `say` if it is a new sentence, the step of a Stepper, the verdict, every readout that changed, and with `sayCaption` the caption if its sentence is a new one. You get all of that without writing anything. It never speaks about the first state.

- `say` is for what the numbers don't tell, for example "A positive." when the reader picks a group and the verdict may stay the same. A verdict or a readout that `say` contains already is not read twice.
- Change `sayKey` (a counter will do) to have the same words read again, after a button that can be pressed twice.
- Give a Readout `spoken="4 metres"` when it prints a unit as a symbol.
- Set `hold` while a replay runs on a clock, as in `hold={state === 'moving'}`. The figure then keeps quiet and reads out what has changed once `hold` is false again. Without it a verdict such as "On its way" is spoken half a second into the replay. A Stepper's Play doesn't need it.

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
| children | What it looks like: a small SVG around 0,0 in pixels, usually a `<Mark>`, or `<Disc>` with a glyph in it. A plain yellow disc if left out. While it is held it is drawn 10% larger, so a thing whose size means something, such as a scratch, belongs in `art`. Then pass `{null}` |
| `look` | The size of what it looks like, so that the focus ring fits: `{ width, height, dx?, dy?, units?, square? }`. In pixels, or drawing units with `units`. 24 by 24 if left out. `dx` and `dy` move the ring off the point, and the plain disc with it. A picture of your own has to be drawn there: `<Disc dx={13}>`, or a `<Mark>` that is wide enough on both sides of 0,0 |
| `touch` | What a finger can hold, if that is larger than the look or stands somewhere else, in the same form as `look`. Never under 44 px |
| `home` | The default place. A dashed outline stays there once the handle has moved. It lies over whatever `art` draws, so for a handle with `{null}` draw it in `art` yourself, under the picture |
| `catches` | A rectangle of the drawing in which a mouse press, a sideways rub or a tap brings the handle to the pointer. An upward swipe still scrolls |
| `order` | A higher number is painted on top. For "last touched on top". Tab order doesn't change |
| `className` | `print` for a handle that lies on a printed plate |

The three ways to move:

- `{ kind: 'free', step, bounds?: { x?: [from, to], y?: [from, to] }, snap? }`. An arrow key moves it by `step`, and ten steps with Shift. Leave `bounds` out, or one of the two, and it goes as far as the stage shows all of it. With `snap` it keeps to multiples of the step, counted from the bounds, so give those then.
- `{ kind: 'line', axis: 'x' | 'y', step, from, to, snap? }`. Along one axis. Home goes to `from` and End to `to`.
- `{ kind: 'stops', stops, up? }`. Between set places, in the order given. It follows the finger, reports the nearest place on every move, and settles when it is let go. Right and Down go on, Left and Up go back. Home and End go to the first and the last stop, and so does an arrow with Shift. `up: 'next'` turns Up and Down round, for a handle that climbs the page as it goes on.

`how` is `{ phase, by, path, stop, loose }`. A drag sends `start`, any number of `move`, and `end`. A key press is a single call with `by: 'key'` and `phase: 'end'`. A tap is a `start` and an `end` at the same point. So a reducer that begins a new stroke does it on `how.phase === 'start' || how.by === 'key'`. `path` holds every point that a fast pointer passed, and for a key the two ends. `stop` is the number of the place in `stops`, and `loose` is where the finger really is, if something of yours has to follow it.

## Under the stage

Put the control that gives the first result first. Controls stand together at the top, 16 px apart, however tall the readouts beside them are, so a lone one needs no wrapper. The verdict is the first readout. A slider prints its own value, so don't give the same number a readout as well.

| Component | Props |
| --- | --- |
| `Slider` | `label`, `value`, `min`, `max`, `step?`, `onChange(value)`, `format?(value)` for the printed text, `spoken?(value)`, `unit?`, `ticks?` (the number of spaces between ticks), `snap?` (values that hold a pointer, never a key), `name?` (below) |
| `Stepper` | `count`, `step` (from 1), `onStep(step)`, `before?` (words for step 0, "17 steps", which also allows step 0), `reach?` (the last step that can be reached), `onPlay?(playing)`. Play goes on every 1.5 s and stops at the end, off screen, at Reset, and when you change the step yourself. To stop it with a change that leaves the step where it is, give the Stepper another `key` |
| `Choice` | `label`, `spoken?` (what a screen reader calls the group, if the label alone is too short), `options` (`{ value, text, label?, disabled? }`, two to five), `value` (or `null`), `onChange(value)`, `help?` (keeps its line when it is empty), `room?`, `name?` (below). An option may take two lines, and the whole row is then 50 px tall and not 44 |
| `Switch` | `label` (can start with a `<Balloon>`), `on`, `onChange(on)`. Named by the thing, or by a statement that is true when it is on |
| `Readout` | `label?`, `value`, `unit?` (one word or several), `tone?` (`'pass'` or `'fault'`), `mark?`, `spoken?`, `room?`. Without a label it is the figure's verdict. A tone brings its tick or cross with it. A long value goes on under its name, and one long word, such as something that the reader has typed, breaks at the edge of the column |
| `TextField` | `label`, `value`, `onChange(text)`, `hint?`, `error?`, `room?`, `maxLength?`, `inputMode?`, `name?` (below). It reports every letter. Clean the text in the reducer, store the clean text and draw it at once |

`room` is the longest text that can stand there: a verdict or a value for a `Readout`, a help line for a `Choice`, a hint or an error for a `TextField`. Its height is kept, so nothing under it moves when the words change. A verdict of more than about 37 characters takes two lines on a phone, and a line of help or an error does at about 60. For a verdict that comes only at the last step, write the Readout from the start with `value=""` and its `room`.

`name` is what the kit builds an id from, and it takes the label if you leave it out. Give one in two cases: the label changes while the figure is in use, or two controls of the figure have the same label. Two choices that are both called "Sign" would otherwise be one group of radio buttons, and picking in one would clear the other without any error. A screen reader would call both of them "Sign" as well, so give each a `spoken` that keeps the printed word in it, such as "Sign of the patient" and "Sign of the donor". The kit builds the id from that too, and then neither needs a `name`.

Most phone keyboards compose, which means that they hold on to a word until it is finished and lose letters if somebody changes the field before that. `TextField` takes care of it. Until the word is done the field shows what was typed, and after that it shows your clean text; your figure hears every letter either way. It also keeps the caret where the reader is typing when your reducer drops or changes a character, such as the curly apostrophe a phone puts in by itself.

A plain button is `<button type="button">`, straight in `controls` or in one of the classes below. The stylesheet does the rest, `disabled` included. The kit has no select.

In a high-contrast mode every control of the kit keeps its shape, its state and one focus ring, in the colours of the mode. A control that you draw yourself has to be looked at there: a test can switch the mode on with `page.emulateMedia({ forcedColors: 'active' })` in Chromium.

These classes arrange the controls:

| Class | What it does |
| --- | --- |
| `buttons` | Two or more buttons in a row, which wraps |
| `control-columns` | Two columns where there is room (from 1100 px) and one elsewhere |
| `control-halves` | Two columns at every width. A slider in it has 156 px on the smallest phone, so its name and value have to be short |
| `control-pair` | Two choices side by side, two thirds and one third wide. Keep both labels short enough for one line, or the rows no longer stand level |
| `switches` | Switches stacked without gaps, in the same columns as `control-columns` |

## Marks on the drawing

These go in `marks`. Places are drawing units, and `dx` and `dy` move a thing off its place in pixels. The `dy` of a `Label` grows with the reader's text size, as the words do, so what is clear of the drawing at 100% is still clear of it at 150%.

| Component | What it draws |
| --- | --- |
| `Label` | Words, 13 px. `at`, `anchor?` (`start`, `middle`, `end`), `dx?`, `dy?`, `soft?` for a name beside its value or a number on a scale, `strong?` for weight 600, `large?` for the characters of a message at 17 px, `live?` for a yellow plate with an ink outline under words that the last action changed, `bare?` for no paper behind the words, `wrap?` in units. `\n` starts a new line. It can hold a `<Balloon>` |
| `Callout` | A numbered pointer. `<Callout n at to? name? wrap? area? casing? plate? signal? />` has its balloon at a fixed place, and the leader runs level or upright and then at 45 degrees. `<Callout n to offset={[24, -24]} gap? area? casing? signal? />` stands beside a target that moves and changes side at the stage's edge. `area` ends the leader in a dot; without it, end the leader at the edge of the object. More below |
| `Dimension` | How long something is. `from`, `to`, the value as text, `reach?` for a line that starts at a point with a mark of its own, `beyond?` (`start` or `end`) for the end where the value goes if it doesn't fit, `outside?` to put it there even when it would fit. The arrows flip outside by themselves |
| `Scale` | A line with ticks and numbers. `from`, `to`, `min`, `max`, `ticks`, `format?`, `line?` (`'object'` when a handle rides on it), `before?` for numbers above it or to its left |
| `Route` | A line something travels along, with an arrowhead. `points`, `line?`, `heads?`, and the token as its child: one `Mark` or `Disc`, which stands with its middle on the line. `line` is `route`, `object` for a hop that is done, `detail`, `context` or `past`, and `heads` is `end`, `both` or `none`. Below |
| `Tick`, `Cross` | `at`, `size?` (10 on or beside an object, 12 standing alone, 24 across an area), `casing?` over print or on hatching, where one arm would be lost among the lines. Without `at` they stand in a line of text |
| `Arrowhead` | `at` its point, `from` the direction it comes from |
| `Mark` | Your own small symbol around 0,0 that keeps its size: `at`, `width`, `height`, `turn?`. With `units` it grows with the drawing. Without `at` it can stand in the key. A letter in it is `<text>A</text>`, which the stylesheet sets at 13 px in the middle of its point; inside `<g className="on-signal">` it takes the ink for yellow. Don't put one in a mark with `units`, where it would shrink |
| `Disc` | The yellow disc of a handle, with a glyph as its child. `size?`, and `dx?` and `dy?` to stand off the point |
| `Spot` | A native button or radio button over a part of the drawing: `x`, `y` (its top left corner), `width`, `height` in units, never under 44 px. It is transparent, pressed or not, so draw the part in `art`. Radio buttons need `name={figureId(6, 'mask', layout.name)}`, and a `<div role="radiogroup" aria-label="...">` around their Spots. A `<fieldset>` would show the browser's border. Where areas stand edge to edge as far as the side of the stage, draw each part 2 px smaller than its area and give the button `className="ring-close"`, or the stage cuts off the focus ring. For a part that should answer the hand as a plain button does, give the button `className="part-button"` and put a `<Mark units>` with the part's outline in it. It is invisible at rest, gets a heavier line under a mouse and turns yellow while it is pressed, and the focus ring goes round it. Write the name of the part as the `Label` straight after the `Spot`, or the yellow covers it |
| `Over` | SVG in drawing units over the marks before it |

All of these but `Scale`, `Route`, `Disc` and `Spot` take a `className`. Use it for `print` on a mark that lies on a printed plate, `on-signal` on one that lies on yellow, and `under-art`. An `Arrowhead` then needs its weight as well: `line-detail print`.

A leader changes its ink with the ground it lies on, and the callout has to be told where that is. `plate` is the rectangle of a printed plate that the leader runs onto, and `casing` clears its way through the printed squares there. `signal` is the same for a yellow area: `signal={rect}` when the leader runs onto it from the page, or plain `signal` when all of it lies on yellow. In the blueprint theme the page's ink is pale and can't be seen there.

Leave out `n` where no key, caption or sentence calls the part by a number: `<Callout at to name="Alarm channel" />` is a leader that ends at its name. Such a name shows in both drawings, since the key has nothing to take it over with, so write it only for the drawing that has room.

`Balloon` is the number on its own. An essay's MDX can print one in a sentence with `import { Balloon } from '@/kit/Balloon'` and `<Balloon n={1} />`. Do that only if both drawings show that balloon.

These go in `art`:

- `<Hatch name="lost" kind="fault">` round the shapes it fills. `fault` always comes with a `<Cross>`. `plain` leans the other way and means a second material, never with a cross; `ink` marks something under attack. `close` is for shapes under 16 px across. The name has to be the only one in the figure. In a scaled group, also give it that group's `scale`.
- `dotsPath(points)` in a `<path className="dots">` for many dots. They are 5 px across, or a smaller size with `style={vars({ '--dot': 'var(--dot-1)' })}` (2.5, 3 and 4 px). `className="dots line-context"` makes them soft, and `dots line-live` yellow, over larger dots in ink.
- The shared objects, each in `kit/objects/`. Mind which point `x` and `y` stand for:

| Object | `x`, `y` | Its other props, in drawing units |
| --- | --- | --- |
| `Phone` | Its middle | `width`; it is twice as tall. `way?`. Children are drawn on the screen, around the middle, and the camera lies over them. `lit?` makes the screen yellow for something that has just come in, with the camera in the ink for yellow; what you draw on it takes `on-signal`. `phoneScreen(width)` is the screen for a clip path |
| `Envelope` | Its middle | `width?` (24), two thirds of that tall. `way?` |
| `Padlock` | The middle of its body, near enough | `scale?` (1 is 24 wide and 28 tall), `open?`, `way?` |
| `SoundArcs` | The point where the sound leaves the object | `turn?` in degrees clockwise from the right, so -90 is up. `heights?` of the two arcs (10 and 18), `gaps?` between them and the point (4 and 8) |
| `Sticker` | Its top left corner | `side` with the light margin, `size` in squares, `plate?` for a printed plate that holds more than the code. Children are drawn in squares, from the code's corner: `<path className="dark" d={darkPath(modules, size, keep?)}>` |
| `breakStrokes` | 0,0 | Not a component but the `d` of a path: two slanted strokes, the glyph of a handle that breaks a link |

`way` is one of `subject`, `context`, `past` and `live`. For an object of your own that comes in the same four, `ways[way]` from `@/kit/objects/ways` holds the classes of its `outline` and of the lines `inside`.

Classes for your own shapes:

| Class | Draws |
| --- | --- |
| none | Object line, 1.5 px |
| `line-detail` | 1 px ink |
| `line-context` | 1 px, softer. In the scene and not in play |
| `line-past` | Dashed |
| `line-route` | Chain line |
| `line-live` | 2 px of yellow, over the same path drawn first with `line-live-edge`, which is 5 px of ink. Reads on dark squares and light ones |
| `solid` | Filled with the page colour, so that it hides what is behind |
| `live` | Yellow fill. Lines and words on it take `on-signal` |
| `kind-1`, `kind-2`, `kind-3` | A fill for the first, second and third of up to three kinds. Give each a second sign, such as a hole or a slit of its own |
| `pass`, `fault` | The two verdict colours, for a line |
| `casing` | The same path drawn first, wider, in the plate's colour, under a line that crosses print |
| `print` | On a group or a mark: keeps the paper theme's colours, for a printed thing |
| `dark` | Solid ink with no outline: the dark squares of a print. With `kind-1` beside it, in that colour |
| `dark-soft` | Beside `dark`: soft ink, for squares that are printed there and are not the subject |
| `on-dark` | Lines and words on a dark square. On a print the label is `<Label className="print on-dark">` |

## Motion

Most of it comes without asking. The first time a reader reaches a figure its drawing is printed: a front of fine teeth crosses the sheet, first the lines of `art`, then the type of `marks`, and the yellow last. If nobody touches it, the first handle makes one small move along the way it can go. After that only what an action changed moves. A `Tick` or a `Cross` that comes is struck, each new shape in a `Hatch` is ruled in line by line, new yellow (`live`) is pulled into register, the digits of a labelled `Readout` turn, a label, mark or handle with a new place settles into it, and Reset runs the front backwards. A press or a key ends whatever is running. **Under a finger that is down nothing runs on:** the change shows in the same frame. With reduced motion, or with JavaScript off, none of this happens and everything is simply there.

What to know when you draw:

- Draw a yellow thing as two shapes, the fill (`className="live" stroke="none"`) and then its outline.
- Give what can fail by itself a shape by itself in the `Hatch`, with a `key`.
- A handle whose picture is in `art` has its shapes in `<g className="handle-art">`, or it can't make its small move.
- A path that should be drawn like a pen stroke when it comes has the class `drawn` and `pathLength={1}`. `registers` is for a filled part that is laid on outlines that are there, `ruled` for a group whose hatching, frame and cross come together, and `laying` for a stroke in a mask that uncovers squares along a way.
- Only a signature figure needs `<Sheet x y width height still={slug}>` from `@/kit/Stage`, written first in `marks`: a part of its drawing on a sheet of its own. `still` is the essay's slug, and the small drawing on the contents page then travels to that sheet when the reader opens the essay.
- The tests see every figure printed already (`e2e/test.ts`). After an action the old drawing lies over the new one for a quarter of a second, as `.stage-old`, so look for parts in `.stage:not(.stage-old)`.

For motion that shows the mechanism itself:

| Hook or part | Use it for |
| --- | --- |
| `Route` | A token that travels one hop. Below |
| `useClock(figure, onTick, onEnd?)` | A replay. `figure` is the ref you gave `<Figure>`. `start(length, from?)` and `stop()`, with a tick every frame. The length comes from data or from `tokenMs('--t-travel')`. `onEnd('over')` says that it has run out and `onEnd('left')` that the figure has left the screen. Your own `stop()` calls neither. With reduced motion there is one tick, at the end |
| `useSettled({ x, y }, now?)` | Numbers that go to a new value over `--t-move`. Draw with what it returns, and compute with your state. It goes there at once during a drag, for a key on a free handle, at Reset, and when `now` is true. After a button, or a key on a slider, it settles. Pass `now` while a clock of yours changes the numbers, or each tick would start a glide of its own. A key that wasn't in the record before, or was `NaN`, appears in its new place. For one drawing after a change it can still hold numbers of things that have gone, so ask your state who is there and never this |
| `useReducedMotion()`, `useOnScreen(ref)` | Rarely needed, because everything above asks for itself |

### A token on a route

`<Route points run={trip} progress={0.6} onArrive={...}>` sends its child from the start to `progress` in `--t-travel` each time `run` gets a new value, a counter for example. A Route that comes into the drawing with a `run` travels at once, so `{hop && <Route run={hop.id} ... />}` works. One that is there when the figure wakes up, or when the window crosses 700 px, stands still with its token at `progress`. With reduced motion the line is drawn from end to end and the token stands where it would have stopped.

`onArrive('arrived')` comes when it gets there. `onArrive('cut')` comes if the figure leaves the screen first or the window crosses 700 px, and most figures treat the two alike. A trip that you end yourself says nothing, whether you give another `run`, set it to `null` or take the Route away, so a late arrival can't be taken for the arrival of the next hop.

For a replay on a clock, give the Route a `driver` ref in place of `run` and call it in `onTick` with a place from 0 to 1. That saves drawing the whole figure sixty times a second. Two things to know. Keep `progress` at 0 while the clock runs, or the token flashes at the end of each new hop. And call the driver with 0 at Reset, because React doesn't know that the token has moved and won't put it back. `app/lab/kit/figures/9-send-the-bus-round.tsx` does both.

## Numbers and words

`kit/format.ts` has the only formatters a figure may use: `fmt`, `thousands`, `percent`, `plural`, `count` (a word up to nine, for the start of a sentence), `list`, `rupees` (takes paise), `measure` (a number you have written yourself, with its unit), `length` (metres), `duration` (milliseconds) and `clock` (minutes after midnight). None of them uses `Intl`, whose output can differ between Node and a browser.

`length` and `duration` choose the unit and the decimals by the size of the number, and 400 metres stay "400 m". `length(4.5, { fine: true })` goes down to centimetres and keeps a decimal under 10 m, and `duration(4000, { tenths: true })` prints "4.0 s" while a value is dragged. Where a figure needs another unit or another rounding, it says so with `measure('0.4', 'km')`. These two, `measure` and `rupees` can also write their units out for a screen reader: `length(4, { spoken: true })`, `duration(4000, { spoken: true })`, `measure('4', 'm', true)`, `rupees(10000, true)`.

A unit follows its number after a no-break space, `\u00a0`, which the formatters write. In a readout the unit then gets its lighter weight by itself. Per cent and degree signs close up.

## Outside the figures

`Term` and `Sources` belong to the page and not to a figure. In MDX, `<Term definition="a number from 0 to 255">byte</Term>` opens on a tap or on focus, in the margin from 1100 px and in the line below that. With JavaScript off the definition shows in brackets. `<Sources sources={meta.sources} checked={meta.factsChecked} />` is the list that ends an essay. An optional `note` is one plain line under that list, such as a trademark notice; an essay sets it as `sourcesNote` in its `meta.ts`.

## Testing a figure

Import `test` and `expect` from `e2e/test.ts`, which fails a test on any console error. Then:

- Wait for `[data-figure="<slug>/<n>"][data-live="true"]` before you touch anything.
- A test may reload the page or go to another one at any moment. Files that are cut off by that are not a failure, and the console stays clean.
- Find a handle with `page.getByRole('slider', { name: 'Coin', exact: true })` and read its `aria-valuetext`. Its place in drawing units is in `--x` and `--y` on its parent element.
- Move it with `press('ArrowRight')`, or with the mouse from the middle of its box.
- After a mouse release, read places with `expect.poll`: a browser reports the release a moment later.
- Make the figure's main gesture, then expect the verdict: `figure.locator('.verdict')`.

`e2e/kit.spec.ts` tests the kit's own promises, so a figure's test needn't repeat them.

### How fast it answers a finger

The budget is 50 ms from the input to the paint that shows it, on a mid-range Android phone. `npm run paint` measures that in Chromium, in a window of 360 px, with touch input and the CPU slowed four times. It reads the lab build in `out/`, so run `npm run build:lab` first, and it serves that by itself.

```
npm run paint -- qr-code 4                          figure 4 of an essay, on its first control
npm run paint -- lab/kit 1 --on Pin                 another control, by the name a screen reader gives it
npm run paint -- http://127.0.0.1:4431/qr-code 4 --against http://127.0.0.1:4432/qr-code
```

A handle or a slider is dragged back and forth. Of buttons, switches and radio buttons it taps every one of the same kind in turn, or only the one you name. `--inputs` says how many moves or taps (40), `--loads` how often the page is loaded afresh (3), and `--trace <file>` keeps the last recording, which Chrome's Performance panel opens.

It prints the median, the 95th percentile and the worst of the whole time and of each part of it:

| Line | What it is |
| --- | --- |
| `delay` | From the event's own timestamp until the page hears of it |
| `script` | The handler: your reducer, `lib/`, and React drawing the figure and changing the page |
| `style`, `layout` | The browser's work on what changed. Chromium often works out the style of things on a stage during layout and counts it there |
| `paint`, `composite` | Recording what the page looks like and handing it on |
| `other` | Hit tests, the browser's own handling of a gesture, and waiting for the next frame |
| `answer` | All of that without the delay. Compare this one |
| `raster` | Filling in the pixels, after the total and on other threads. The slower CPU doesn't apply to it |

Leave `delay` out of any judgement of a figure. No figure causes it: an empty page with one handler shows the same 13 ms at the median and 24 at the 95th percentile when a test touches it, and 1 ms when the test uses a mouse. How long a real phone takes there, nobody has measured.

Other programs swing every number, by a factor of two on a busy machine. So never compare a run with one from an hour ago. To see what a change did, keep the old `out/`, serve both builds and use `--against`, which takes the two pages in turn within the same minutes. The first input after a load has a line of its own, because the browser compiles the code then.

## Checklist

A figure is finished when all of this is true.

- [ ] The default state already shows something true, and the caption at rest says it. With JavaScript off it still makes sense.
- [ ] The first gesture gives a result, and the title invites it.
- [ ] Both drawings are done by hand and checked at 360, 620 (a window of 760) and 880 px, in both themes. No label touches another, or leaves the stage.
- [ ] At rest only what can be grabbed is yellow, and Reset clears the rest.
- [ ] Every failure has its cross or its hatching, and every colour a second sign.
- [ ] Tab goes through the handles and controls in the order they matter, and arrows do everything a drag does. The page keeps 52 px between the edge of the window and whatever has the focus, so the figure needs no scroll margin of its own.
- [ ] A drag changes the drawing and the readouts while the finger moves.
- [ ] Handles and their focus rings stay inside the stage, and the development console is quiet.
- [ ] `captionRoom` holds the longest caption, and every verdict, help line or error that can wrap has its `room`, so the page doesn't jump.
- [ ] The words come from `strings/en.ts`, a value that is spoken has its units written out, and the description fits the default state.
- [ ] It has one end-to-end test of its main gesture and verdict, and it is within 40 kB.
