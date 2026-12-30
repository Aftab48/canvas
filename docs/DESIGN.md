# Design

Canvas looks like a service manual for things with no visible parts: ink line drawings with numbered callouts on drafting paper, which become a blueprint in the dark theme. One yellow follows the reader's hand, filling whatever can be grabbed and whatever the last action changed, and almost nothing else on the page has a colour at all.

The references behind these decisions are in [design-research.md](design-research.md). "The spec" below means the owner's design guide for this site. Where this page and the spec disagree, the last section but one says why.

## Principles

1. **The drawing is the interface.** You drag the satellite, not a slider that stands in for it, wherever that's possible.
2. **Yellow follows the hand.** It means "you can grab this" or "you just changed this", and it never decorates.
3. **Line, not fill.** Objects are outlines. The only fills are the yellow and the hatching that marks a state.
4. **Structure carries meaning.** A number is a callout or a real sequence. A rule separates two things. Nothing gets a box for the look of it.
5. **A drawing never shrinks its words.** Strokes, labels and anything you touch keep their real size on every screen.
6. **Quiet chrome.** The header, controls and captions step back so that the drawing and the prose carry the page.

## Colour

Two themes, named paper and blueprint. A script recomputed every ratio below on 25 December 2026 with the WCAG 2 formula, against the page colour of the same theme.

| Token | Paper | Contrast | Blueprint | Contrast | Used for |
| --- | --- | --- | --- | --- | --- |
| `--paper` | `#F1F3EF` | | `#123A66` | | Page and stage |
| `--ink` | `#16263A` | 13.70 | `#EAF0F5` | 10.03 | Text, object lines, rules |
| `--ink-soft` | `#4A5969` | 6.43 | `#AFC0D2` | 6.20 | Captions, notes, context, past positions |
| `--grid` | `#D5DBD7` | 1.26 | `#24508A` | 1.42 | The stage grid and nothing else. Never text |
| `--signal` | `#FFD21F` | 1.30 | `#FFD21F` | 7.95 | Fill of a handle or a just-changed part, focus rings, selected text |
| `--on-signal` | `#16263A` | 10.56 on yellow | `#16263A` | 10.56 on yellow | Text on yellow |
| `--fault` | `#BF311B` | 5.12 | `#FF9580` | 5.41 | Failed, blocked. Always with hatching or a cross |
| `--pass` | `#0B7564` | 5.02 | `#5FD6C1` | 6.51 | Succeeded. Always with a tick or a label |
| `--kind-1` | `#2A62C9` | 5.10 | `#9CC2FF` | 6.35 | First of up to three kinds |
| `--kind-2` | `#7043C4` | 5.72 | `#CDB6FF` | 6.44 | Second kind |
| `--kind-3` | `#A8540A` | 4.78 | `#FFB876` | 6.79 | Third kind |

On paper the yellow has almost no contrast with the page, which is why it always sits inside a 1.5 px ink outline. Links are ink with an underline; a blue link would be the most saturated thing on most pages.

A figure that has to tell more than three kinds apart uses pattern or position for the rest. No essay has an accent colour of its own.

The blueprint ground was the one colour left open until there were pages to look at. On a page with a drawing, the spec's `#12294A` and the lighter `#123A66` both worked. On the contents page, where nothing but type and rules sits on the colour, `#12294A` was the navy that any site turns when it goes dark, and `#123A66` still looked like a blueprint. In lightness it falls between the two real sheets the research sampled, from 1904 and 1925. The grid moved to `#24508A` with it.

## Type

Two families with separate jobs. Literata is for reading. Barlow is for everything drawn or operated, and its condensed widths fit labels into tight drawings.

| Role | Token | Face | Size / line, px |
| --- | --- | --- | --- |
| Essay title | `--type-title` | Barlow Condensed 600 | 44/46, phone 34/36 |
| Contents entry | `--type-entry` | Barlow Condensed 600 | 34/36, phone 28/32 |
| Section heading | `--type-section` | Barlow Semi Condensed 600 | 26/30 |
| Body | `--type-body` | Literata 400 | 19/30, phone 18/29 |
| Margin note, sources | `--type-note` | Literata 400 | 15/22 |
| Caption | `--type-caption` | Literata 400 italic | 16/24 |
| Figure title, site name, characters of a message on a drawing | `--type-figure` | Barlow Semi Condensed 600 | 17/22 |
| Drawing label, key, balloon | `--type-label` | Barlow Semi Condensed 500 | 13/16 |
| Readout | `--type-readout` | Barlow 600, tabular figures | 17/24 |
| Control label, meta line | `--type-control` | Barlow 500 | 15/20 |
| Title on a share image | `--type-share` | Barlow Condensed 600 | 48/48 |

Sizes are written in rem, so the pixel values hold for a browser at its normal text size and grow for a reader who has asked for larger text. The meta line under a title ("Updated 25 Dec 2026, 9 min") is in Barlow because it files the page; the serif is kept for words that explain something.

The rupee sign in Barlow text comes from Roboto, since no width of Barlow has one. `scripts/make-fonts.py` built the font files, and their licences sit beside them in `styles/fonts/`.

## Layout

Everything hangs from one left edge: site name, titles, prose, figure rules, stage, controls, caption. A second edge starts 640 px in, where the margin column begins, and the same line serves margin notes, a figure's readouts and the right-hand part of a contents row.

```
1100 px and wider: an 880 px block, centred in the window

|<------------- 620 ------------->|20|<--- 240 --->|

 Canvas                               About  Theme
 --------------------------------------------------
 How a QR code survives damage
 Updated 25 Dec 2026, 9 min

 Prose                                margin note
 ..............................       ............
 ..............................       ............

 ================================================== 1.5 px
 Figure 1  Scratch the code                 [Reset]
 [ stage, all 880, grid only                      ]
 Check bytes                          Errors 2
 |--|--|--O--|--|--|                  Recovered yes
 One sentence in italic.
 (1) Message bytes  (2) Check bytes
 -------------------------------------------------- 0.5 px
```

```
700 to 1099 px: one 620 px column     Under 700 px: 16 px side padding

 Canvas         About  Theme           Canvas  About  Theme
 ----------------------------          --------------------
 Prose                                 Prose
 ..............................        ....................
     note, indented                       note, indented
 ..............................        ....................
 ==============================        ====================
 Figure 1  Title        [Reset]        Figure 1  Title [Reset]
 [ stage, 620                 ]       [ stage, edge to edge  ]
 controls          readouts            controls
 caption                               readouts
 ------------------------------        caption
                                       --------------------
```

Spacing runs on an 8 px unit. Paragraphs are 24 px apart, a figure or a new section gets 48. Text is left aligned and never justified. The stage has square corners, controls have 2 px, and nothing has a shadow or a colour wash. (The stylesheets do use `linear-gradient` and `box-shadow`, to paint flat hairlines and the hard edge of the focus ring.)

A screen with fewer than 1.5 dots to the pixel can't draw a 1.5 px rule or a 0.5 px one; it rounds both to 1 px and drops the grid. On those screens the heavy rule is 2 px, and the light rule and the grid take a whole pixel at half strength, so the two rules still differ.

The contents page has no headline. It's the header, then (from phase 2) a working figure, then one ruled row per essay. A row's right-hand column holds a small still of the essay's drawing; until the essay exists, the word "Coming" stands there instead and the title drops to `--ink-soft`.

## Drawing language

| Mark | How it's drawn |
| --- | --- |
| Object line | 1.5 px `--ink`, round joins |
| Detail line | 1 px `--ink` |
| Context | 1 px `--ink-soft`, solid. For whatever the figure isn't about |
| Past or hidden | 1 px `--ink-soft`, dashed 4 on, 3 off |
| Path or route | 1 px `--ink`, chain line 10 3 2 3 |
| Stage grid | 0.5 px `--grid`, every 8 px |
| Handle, or just changed | `--signal` fill under the 1.5 px ink outline. Handles are round, apart from essay 1's scratch and logo |
| Failed or blocked | Diagonal hatch in `--fault`, 1 px lines 6 px apart, plus a cross. 4 px apart in a shape under 16 px across |
| Second material | Hatch in `--ink-soft`, 4 px apart, leaning the other way. Never with a cross |
| Callout | A leader at 0 or 45 degrees and an 18 px numbered balloon (22 px for two digits), filled with the page colour. The leader takes the ink of a print or of yellow where it crosses one. With no number to refer to, it ends at the name |
| End of a leader | A 5 px dot when it points at an area. When it points at an object it stops at the edge |
| Dimension line | 1 px, with the value in a break in the line and open arrowheads. The arrows flip outside when the gap is short. The value can stand beyond the end where a break would cut something that matters |
| Reach line | A dimension line from a point that carries a mark already, so it has no arrowhead there |
| Arrow | An open two-stroke head in the weight of its line |
| Objects | Flat front view, or a plan seen from above on a map. Nothing is isometric. The same object keeps the same view everywhere. Essay 7's building has its front wall cut away, so that you see into the shafts |

Three dash meanings is the limit. When prose or a caption refers to a part it says "hatched" or "dashed" or prints the balloon, and never "darker", because darker stops being true in the other theme.

## Motion

The site is a set of printed drawings, so things move the way a print is made. One front, cut into fine teeth at the 45 degrees of the hatching, crosses the sheet from the top left to the bottom right, and a drawing comes up as hatching that closes: lines first, then type, and the yellow last, which lands a hair out of register and is pulled home. After that only what the reader changed moves, in the same few ways.

| Moment | What moves | How long |
| --- | --- | --- |
| A figure is reached for the first time | The drawing is printed, once | 800 ms |
| Nobody has touched it yet | Its first handle makes one small move along its way, and once more five seconds later | 700 ms |
| An action changed something | New yellow is pulled into register, hatching is ruled in line by line, a tick or a cross is struck, digits turn, parts settle | 120 or 240 ms |
| An action prints a whole new drawing | The new print comes up over the old one | 240 ms |
| Reset | The front runs backwards | 240 ms |
| A flow | The token travels one hop | 600 ms |
| A row of the contents is pointed at or focused | The handle in its still makes the small move | 700 ms |
| Contents to essay | The still becomes the sheet of the first figure | 400 ms |
| Another theme | The front crosses the whole page | 600 ms |
| A term opens | A line runs from the word to its definition | 240 ms |

What never happens: under a finger that is down nothing runs on, because the hand is the motion. Prose, titles, captions and controls don't move. Nothing loops, nothing follows the scrollbar, and nothing keeps a reader waiting, since any press or key ends what is running. A failure is ruled in and stays; it doesn't flash.

| Token | Value | Used for |
| --- | --- | --- |
| `--t-quick` | 120 ms | A control or handle acknowledging input, yellow pulled into register, a label as the front goes by |
| `--t-move` | 240 ms | A part settling, a stroke struck, hatching ruled in, a digit turned, Reset |
| `--t-travel` | 600 ms | One hop in a flow, and the front across the page |
| `--t-pass`, `--t-lag`, `--t-spot` | 400, 90, 560 ms | The first print: the front, the delay from plate to plate, when the yellow lands |
| `--t-nudge`, `--t-wait`, `--t-wait-again` | 700, 1,200, 5,000 ms | The small move, and the waits before it |
| `--register`, `--nudge` | 4 px, 10 px | How far out of register a plate lands, and how far the small move goes |
| `--ease` | `cubic-bezier(0.2, 0, 0, 1)` | Everything that settles |
| `--ease-pass` | `linear` | The front, because a press runs at one speed |

With reduced motion every duration is zero. Drawings, changes, themes and pages are simply there, and a travelling token becomes a drawn route from start to end. Play in a Stepper keeps its 1.5 s a step, since that is time to read and nothing moves in it. With JavaScript off the server's drawing is there from the start.

## Words in the interface

A control says what it does in the reader's terms: "Scratch", "Send payment", "Reset". A readout names the thing measured and gives its unit, "Damage 12%". Percent and degree signs close up to the number; other units take a thin space and weight 400. A verdict is a plain sentence, "Still scans". Sentence case everywhere, no capitals for effect, no arrows on links or buttons, no exclamation marks.

## Figure anatomy and the class contract

The kit writes all of this markup, so a figure uses components and, for its own shapes, the line and fill classes. How to build one is in [kit/README.md](../kit/README.md). The figure and its marks are styled in `styles/figure.css`, controls and the focus ring in `styles/base.css`, terms, sources and the contents row in `styles/pages.css`. `/lab/kit` in a lab build shows every part in use.

```html
<figure class="figure" id="figure-3" aria-labelledby="figure-3-title">
  <div class="figure-head">
    <h3 class="figure-title" id="figure-3-title"><span class="figure-number">Figure 3</span> Corrupt a byte</h3>
    <button class="figure-reset needs-js" type="button">Reset</button>
  </div>
  <div hidden id="figure-3-description">The figure at rest, in words.</div>
  <div class="figure-stage">
    <div class="stage-layout stage-wide" style="--stage-width:880;--stage-height:400">
      <svg class="stage" viewBox="0 0 880 400" role="img" aria-labelledby="figure-3-description">...</svg>
      <span class="stage-mark" style="--x:424;--y:264" aria-hidden="true"><span class="balloon">1</span></span>
      <div class="handle-place" style="--x:300;--y:200">
        <span class="handle-look" aria-hidden="true">...</span>
        <div class="handle needs-js" role="slider" tabindex="0" aria-label="Coin" aria-valuetext="Column 28, row 18"></div>
      </div>
    </div>
    <div class="stage-layout stage-narrow" style="--stage-width:360;--stage-height:300">...</div>
  </div>
  <div class="figure-panel">
    <div class="figure-controls needs-js">...</div>
    <div class="figure-readouts">
      <p class="readout verdict"><output aria-live="off">Still scans</output></p>
      <p class="readout"><span class="readout-label">Errors </span><output aria-live="off">2</output></p>
    </div>
  </div>
  <figcaption class="figure-legend">
    <div class="caption-place"><p class="figure-caption">One sentence.</p></div>
    <ol class="figure-key"><li><span class="key-mark"><span class="balloon">1</span></span> <span>Message bytes</span></li></ol>
    <p class="figure-note">What the figure leaves out.</p>
  </figcaption>
  <div class="visually-hidden" role="status" aria-live="polite"></div>
</figure>
```

A figure is a stacking context of its own, by `isolation: isolate` on `.figure`, so that a browser keeps what it has painted of the other figures while one of them changes. A `z-index` inside a figure therefore sorts that figure's own parts and nothing else. However high it is, it can't lift a part over the text around the figure or over the next one. Each drawing sorts its marks in the same way, because `.stage-layout` is isolated too. A definition that opens in the margin gets its `z-index` from the page, so it lies over any figure that it reaches.

The frame, and what is under the stage:

| Class | What it does |
| --- | --- |
| `.figure`, `.figure-bare` | 1.5 px ink rule above, 0.5 px below. Spans the full block. A bare figure has neither rule nor title line, for use outside an essay. Below 1100 px its caption comes straight under the drawing, then the controls and readouts, then Reset, which from 700 px stands at the right-hand end of the readouts' row. From 1100 px the stage takes the prose column with the caption under it, and the margin column beside it has the controls, the readouts one above the other, and Reset level with the foot of the stage |
| `.figure-head`, `.figure-title`, `.figure-number` | The title line. "Figure 3" in 400, the title in 600 |
| `.figure-reset` | The Reset button, at the right end of the title line. Its outline is 32 px tall and its touch area 44 |
| `.figure-panel`, `.figure-controls`, `.figure-readouts` | Controls at the left edge, readouts on the second edge. Stacked under 700 px, controls first. With no controls beside them the readouts stand at the left edge, in a row |
| `.control-columns`, `.control-halves`, `.control-pair`, `.switches`, `.buttons` | Two columns of controls from 1100 px, two columns at every width, two choices side by side, a stack of switches with no gaps, buttons in a row. A button that stands straight in the controls or in one of the first two is as wide as its words |
| `.readout`, `.readout-label`, `.verdict` | A name and its value, both of which may wrap. A value that goes on a line of its own starts under the name, and one long word breaks before it leaves the column. The verdict has a row to itself, with its tick or cross in front. A unit goes in `<span class="unit">` with a no-break space before it |
| `.caption-place`, `.caption-room` | The caption lies on top of the longest one it can become, which is invisible, so the page below keeps still |
| `[data-room]` | The same for a verdict, a value, a help line or an error. The longest text is in the attribute, and the words that count are in one element inside |
| `.figure-legend`, `.figure-caption`, `.figure-key`, `.figure-note` | The italic caption, the callout key, and one plain line about what the figure rests on |
| `.key-narrow`, `.key-gone` | A key, or one line of it, that shows only under 700 px, and a line that is invisible but keeps its room |

The stage and the marks on it:

| Class | What it does |
| --- | --- |
| `.figure-stage` | The live area: the 8 px grid, square corners, no border. Edge to edge under 700 px |
| `.stage-layout`, with `.stage-wide` or `.stage-narrow` | One of the two drawings. It takes its shape from `--stage-width` and `--stage-height`, in its own drawing units, clips what leaves it, and is never under 300 px tall on a phone. The narrow one stops growing at 480 px and stands in the middle |
| `.stage`, `.stage-over` | The SVG, and more SVG over the marks. Lines default to object lines, and no stroke scales with the drawing |
| `.mark` | A small SVG that keeps its size in pixels, on the stage, in the key or in a line of text. A `<text>` in it is a 13 px letter in weight 600, centred on its point |
| `.stage-mark` | Anything placed over the drawing at `--x` and `--y` in drawing units, and `--dx` and `--dy` off that in pixels. A label has its `--dy` in rem, so that larger type doesn't ride up into the thing it names |
| `.under-art`, `.on-top` | On a mark: it lies under everything in the drawing's SVG and over the grid, where a filled shape hides it, or over the marks written after it, for a thing that passes over others on its way |
| `.stage-label`, with `.label-soft`, `.label-strong`, `.label-large`, `.label-bare`, `.label-live`, `.label-wrap` | A 13 px label, backed with the page colour so that grid and lines break behind it. Large is 17 px. Bare has no backing, and live has a yellow one with an ink outline |
| `.stage-area`, `.stage-spot` | A transparent box over a part of the drawing, at least 44 px, that holds a native button or radio button. It stays transparent while it is pressed or switched off |
| `.ring-close` | On the button in a `.stage-spot`: the focus ring lies straight round the area, not 2 px clear of it. For areas that stand edge to edge as far as the side of the stage, which would cut the ring off |
| `.part-button` | On the button in a `.stage-spot`: it holds a mark with the part's own outline, which gets heavier under a mouse, turns yellow while it is pressed and has the focus ring round it |
| `.handle-place`, `.handle-look`, `.handle`, `.handle-catch` | A handle: where it stands, its picture, the transparent box over that which takes the finger and the focus, and the area from which a press or a sideways rub brings it to the finger. Only `.handle` keeps a finger from scrolling the page |
| `.line-detail`, `.line-context`, `.line-past`, `.line-route` | The other line types, on a shape or a group |
| `.line-live`, `.line-live-edge` | A 2 px yellow line, and the 5 px ink line that goes under it on the same path |
| `.solid`, `.live`, `.dark`, `.dark-soft` | Filled with the page colour to hide what is behind, the yellow fill, the solid ink of a print, and beside that soft ink, for the squares of a print that aren't the subject |
| `.kind-1`, `.kind-2`, `.kind-3` | Filled with the colour of one of up to three kinds, which also differ in pattern or shape |
| `.pass`, `.fault`, `.hatch` | The verdict colours on a line, and the lines of a hatch pattern |
| `.on-signal`, `.on-dark` | Lines and words on yellow, which take `--on-signal` in both themes, and on a dark square, which take the page or plate colour |
| `.print` | Keeps the paper theme's colours, for a printed thing and whatever is drawn on it |
| `.casing` | A wider line in the plate's colour under a line that crosses printed squares |
| `.leader`, `.leader-dot`, `.dots` | A callout's line, its 5 px end dot, and many dots as one path, 5 px across or the size in `--dot` |
| `.plate` | A layer over the whole stage that is clipped to a part of it, for the stretch of a leader that lies on a print or on yellow |
| `.balloon`, `.balloon-wide` | The numbered balloon, for the stage, the key and a sentence |

Controls and words:

| Class | What it does |
| --- | --- |
| `.slider`, `.slider-head`, `.slider-value`, `.slider-snap` | A label and its value over a native range input. `--ticks` on the scale is the number of intervals, 10 if left out. A snap point is a longer tick |
| `.choice`, `.choice-row`, `.choice-tight` | A `fieldset` with a legend and a row of `<label><input type="radio"><span>…</span></label>`. The chosen one has an ink bar along its foot. Four or five options give up their padding at the sides and may take two lines, which makes the row 50 px tall and not 44 |
| `.switch` | A `label` holding its name and `<input type="checkbox" role="switch">`. Switched on, an ink bar joins the end of the track to the thumb |
| `.stepper`, `.stepper-count` | Back, Next and Play, then "Step 3 of 7" |
| `.field`, `.control-help` | A line of text to type, 16 px so that an iPhone doesn't zoom in, and the line under it, which keeps its height when it is empty |
| `.term`, `.term-word`, `.term-definition` | A defined word, dotted underneath, and its definition: in the margin from 1100 px, in the line below that |
| `.contents-still` | The small drawing in a contents row, in the right-hand column from 700 px and under the text below that |
| `.needs-js` | Hidden when JavaScript is off. In a figure that is not live, also hidden while the shell's files fail to load or take longer than ten seconds |

`button`, `select` and `input[type=range]` are styled as elements and need no class. Every one of them, each option in a `.choice` and the whole of a `.switch` is at least 44 px tall. A button goes yellow while it is pressed, and at no other time. One that is switched off has a dashed outline and soft ink, and an option that can't be chosen is struck through.

Focus is a 3 px yellow ring with a 1.5 px ink outline, 2 px clear of whatever has it. On a slider or a switch the ring goes round the thumb. A handle is an HTML element laid over the drawing, so it has the same ring, drawn round its picture and not round its touch area. When Tab brings a control into the window it stops 52 px from the edge, so the ring isn't cut there, and a link to a figure leaves 24 px above it. Firefox leaves a control where it is while any part of it shows, so a tall one, such as a button over a part of a drawing, can still stand half outside the window there.

A high-contrast mode replaces the colours of text and boxes and leaves an SVG alone. `--paper`, `--ink` and `--ink-soft` therefore become the mode's own two colours there, or a reader who chose the paper theme on a dark system would get navy lines on black. A print keeps its light plate. The mode also drops gradients and shadows and paints whatever is transparent. Sliders and switches keep their own drawing for that reason, in the mode's ink and with the yellow thumb, which looks like a handle on the stage there too.

## The stage on phones

One drawing can't serve both ends. Shrink an 880-unit drawing to a 360 px screen and a 13 px label becomes 5 px, which is exactly where most of the references fail.

So a stage has two layouts. The wide one is drawn in an 880-unit viewBox and used from 700 px; the narrow one is drawn in a 360-unit viewBox at least 300 units tall and used below that, up to 480 px across. The server renders both and CSS shows one. Three things ignore the scale inside either of them: strokes, text, and the 44 px touch area of anything draggable.

Where the wide layout names its parts on the drawing, the narrow one keeps only the balloons, at full size, and the names move down into the key.

The placeholder is a simpler case. It has one layout, centred in a stage 300 px tall on a phone, so its dot does shrink there. You can't drag that dot, only the slider that moves it, which is why it stays an outline until it has moved and turns yellow after that.

## Share images

The picture a link shows in a chat is a card of 600 by 315 px, photographed at two dots to the pixel, which gives the 1200 by 630 that chat apps ask for. Laid out at 1200 px, the 1.5 px lines and the grid would shrink to nothing once an app scales the picture down.

It holds the signature figure at rest on the stage grid, in the paper theme, with the essay's title at the top left in `--type-share` and the site's name at the bottom left in `--type-figure`. The figure's own parts draw it, in `content/<slug>/share.tsx`, so the picture can't show something the figure doesn't. `npm run share` takes the photographs.

The icon on an iPhone's home screen, `app/apple-icon.png`, is the mark from the browser tab on the paper colour, 180 by 180 px. It has no square drawn round it, because the phone cuts the tile's corners off and the tile's own edge does that job. `node scripts/touch-icon.mjs` draws it from `app/icon.svg`.

## Review against the generic defaults

The frontend-design skill lists five looks that generated pages fall into. An honest line on each, written from the screenshots:

1. **Cream page, serif display, terracotta accent.** No. The paper is a cool grey-green, titles are a condensed sans, and the accent is yellow.
2. **Near-black page with one neon accent.** The closest risk, and the first version of the blueprint theme failed it on any page without a drawing. The lighter ground fixed that, along with the grid. What's left of the resemblance is one yellow on a dark page, and that yellow appears only where a hand can go.
3. **Broadsheet with hairline rules, square corners and dense columns.** The rules and square stages are here on purpose, and the contents page, five titles between rules, comes nearest to it. It has one column, a condensed sans and a lot of air, so it reads as a parts list and not as a front page. The working figure and the stills arrive in phase 2 and will pull it further away.
4. **Rounded cards with soft shadows.** None.
5. **Template chrome.** No capitals above headings, no middle dots, no monospace labels, no arrows. The meta line joins its two facts with a comma, and the source list lost its numbers because no sentence refers to a source by one.

## Where this departs from the spec

1. **Yellow means less.** The spec has it as "this is live" or "you just changed this". Here live means "you can grab this", so at rest a figure's only yellow is on its handles. A highlight that is always on stops telling the reader anything, as the Dribbble reference showed.
2. **Two stage layouts, and three things that never scale.** The spec wants text never under 12 px and stages at least 300 px tall on phones. A single scaled drawing can't do both.
3. **A balloon can sit in a sentence.** It ties a word to a part without spending a colour, and works for a reader who can't tell the colours apart.
4. **Leaders end in a 5 px dot on an area and stop at the edge of an object; balloons are filled with the page colour and widen to 22 px for two digits.** Print practice. The dot settles what the number refers to.
5. **Two more line types,** route and context. The spec has one dashed line for "past or hidden", and essays 2, 3 and 5 draw routes. Reduced motion needs a drawn path as well.
6. **Dimension lines** are part of the drawing language, so a measurement can sit on the thing it measures.
7. **A dragged handle may leave a dashed outline at its starting place** until Reset, which shows what Reset will undo. Each figure decides.
8. **The theme switch is a native select** labelled "Theme". It has three states, the keyboard works for free, and it fits a 360 px header.
9. **One borrowed glyph.** The spec allows two families. Barlow has no rupee sign and Literata's is a serif, so Barlow text takes that single character from Roboto.
10. **The fonts are custom subsets,** 12 files and about 167 KiB, with Barlow's hinting removed. Only Literata 400 and Barlow Condensed 600 are preloaded, since they set the prose and the titles.
11. **Each figure is its own React root** in the built site, because Next's client runtime is taken out of the pages. That's why no figure uses `useId` or reads a context from outside itself.
12. **Contents titles have a type role of their own.** The spec's table has none. They use the essay title's face at its phone size, a step smaller on phones.
13. **The blueprint ground is `#123A66`, not `#12294A`,** and its grid `#24508A`. The colour section says why. Every text and line colour was recomputed on it, and the lowest is `--fault` at 5.41 to 1, against the 4.7 the spec asks for.
14. **Rules and grid change weight on low-resolution screens,** because 1.5 px and 0.5 px don't exist there.
15. **Nothing is isometric.** The spec allows it for physical things. Every scene in these essays is flat, and one phone turned to an angle would be the odd one out, so an object is a front view, or a plan on a map.
16. **In essay 4 the people a request has found are yellow at rest.** The spec asks for yellow matched donors, and a reader with JavaScript off has to be able to find them. They are smaller than any handle and carry no sign, so they don't look like something to drag.
17. **Hatching has three more uses.** A fault hatch with two slanted strokes in place of the cross means that nobody answered (essay 2, where silence and a refusal have different consequences). A hatch in soft ink, leaning the other way, is a second material, as in a section drawing (essay 1's check bytes). A hatch in ink with a cross is a blood cell under attack, because a red hatch on a blood cell would say that red means blood.
18. **A printed code keeps the paper theme's colours in blueprint.** Codes need a light margin, "dark square" has to stay true in both themes, and somebody may point a second phone at the screen.
19. **A dashed box may say "Not documented",** for what no public document tells. A cross or a "no" there would be a guess.
20. **The reach line,** beside the dimension line. It starts at a point that has a mark of its own, and an arrowhead there would lie on top of it.
21. **Two handles aren't round,** the scratch and the logo in essay 1, since there the damage is the thing you drag. Each has a circle inside it that keeps the sign.
22. **One plain line may stand under the key,** saying what a figure rests on or leaves out. It is neither the caption, which says what just happened, nor a name of a part.
23. **The key hides from 700 px when the names stand on the drawing,** because it would only repeat them.
24. **Narrow drawings stop growing at 480 px.** Up to 699 px the tallest would otherwise reach 870 px, more than most screens.
25. **One live region for each figure.** The spec has every readout announce itself. It still does as far as a reader can tell: any change is read out politely, once they have been still for half a second. It goes through one region so that a drag doesn't flood a screen reader and the verdict comes before the numbers.
26. **The space before a unit is a no-break space.** The spec asks for a thin space, and no width of Barlow has that character. Barlow's own space is a fifth of an em, which is as wide as a thin space, so the page looks the way the spec wants it.
27. **Dashed also means "not here for now":** a donor who is ruled out, a part switched off, a door nobody reached, a button that can't be pressed. It's the spec's "hidden", stretched a little.
28. **Essay 3's button says "Measure again"** where the spec wrote "New noise". The spec's own rule is that a control says what it does in the reader's terms, and nobody has met noise yet at that point.
29. **In essay 4, donors whose group can't be used are small soft dots,** and only a donor of the right group who is ruled out or too far keeps the spec's dashed outline. Dashing them all would put 294 dashed rings on a phone.
30. **On a handle with stops, Shift and an arrow go to the first or the last stop.** The spec has ten units for Shift, and no handle here has more than eight stops, so ten of them would always be the end anyway. A handle that moves freely or along a line keeps the spec's one and ten.
31. **A bare figure has its caption straight under the drawing, ahead of the controls and readouts,** where the spec's wireframe puts it after them. It has no title line, so the caption is what tells the reader what to do.
32. **A leader may end at a name and have no balloon.** The spec ends every leader in a number. Where nothing refers to the part by one, a number would send the reader looking for a key line that isn't there.
33. **Things move.** The spec has no entrances and lets nothing move by itself. On 25 December 2026, after seeing the site, the owner asked: "at the end please add proper animations to all. i dont want it to look static and bland". So each figure is printed once when it is reached, an untouched handle shows twice that it can be moved, and pages and themes change with the same front. The spec's other rules on motion stand: the reader's hand drives every figure, nothing loops, nothing follows the scrollbar, and reduced motion switches all of it off.
34. **Essay 4 had two lines under its byline as a draft, and has one now.** "Draft, awaiting medical review" is in ink, because it changes how far to trust the page, and went when the owner confirmed the review. An unlisted essay still gets it. The line about blood banks is a note in soft ink and stays. The spec asks for both lines and doesn't say how they look.
35. **A share image may cut its drawing off at the edge.** The spec asks for the signature figure. At the size of a chat, the whole of a map or a phone would be too small to read, so the card shows the part that says what the essay is about.
36. **Essay 6 has two figures with more yellow at rest than a handle.** In figure 2 it is six tickets, since each can be dragged. In figure 7 it is your ticket and the stretch of the route it is for, because the two knobs hold both. In figure 6 a stretch that has just opened to everybody is yellow and says "Open".
37. **A part of a drawing can be a button.** You cancel a passenger by tapping the ticket, so the ticket has the states of any other button here: heavier under a mouse, yellow while pressed, a focus ring. One soft line on the drawing says that it can be tapped, and goes after the first time.
38. **The doors of essay 7's lifts are frosted.** They are the page colour at 60 per cent, the only fill on the site that lets something through. You see who is inside, and whether the doors are open. A folding grille would be the usual thing in an old Indian lift, but lines at 45 degrees mean a fault here.
39. **Solid ink also means "you", or a button that is lit.** Until essay 7 it was kept for print. Yellow is taken by the hand, and a filled figure is found at once in both themes. In essay 6 your ticket has two extra lines for the same reason, because names have to be read on it.
40. **Essay 7's people have a head and legs.** In essay 4 a person is a circle, a place on a map seen from above. Here they stand on a landing seen from the front, walk in and queue.
41. **A clock can run faster than life, and then the drawing says how much.** In essay 7 a lift takes a minute over its trip, so its figures run at 6 to 60 times real speed, print the pace beside the time, and can be stopped, dragged and stepped through. None of them starts by itself.
42. **A chart may grow out of the drawing.** The floors of essay 7's building run on to the right as the lines of its chart, and the lift draws its own track there. A label on it belongs to a 5 px dot, since a line that turns often has many places a loose label could mean.

## Token reference

All of these are in `styles/tokens.css`, and nothing outside that file may write a colour, a font, a type size, a duration or an easing. `npm run lint` checks.

| Property | Paper | Blueprint | Use |
| --- | --- | --- | --- |
| `--paper` | `#F1F3EF` | `#123A66` | Page, stage and control background; the inside of a balloon |
| `--ink` | `#16263A` | `#EAF0F5` | Text, object lines, rules, outlines |
| `--ink-soft` | `#4A5969` | `#AFC0D2` | Notes, captions, meta line, context lines, past positions |
| `--grid` | `#D5DBD7` | `#24508A` | Stage grid only |
| `--signal` | `#FFD21F` | `#FFD21F` | Handles, just-changed parts, focus ring, selected text |
| `--on-signal` | `#16263A` | `#16263A` | Text on yellow |
| `--fault` | `#BF311B` | `#FF9580` | Failed or blocked, with hatching or a cross |
| `--pass` | `#0B7564` | `#5FD6C1` | Succeeded, with a tick or a label |
| `--kind-1` | `#2A62C9` | `#9CC2FF` | First kind in a figure |
| `--kind-2` | `#7043C4` | `#CDB6FF` | Second kind |
| `--kind-3` | `#A8540A` | `#FFB876` | Third kind |

The rest are the same in both themes. Where the value on a phone differs, it follows the semicolon.

| Property | Value | Use |
| --- | --- | --- |
| `--serif` | `'Literata', 'Literata Fallback', 'Literata Fallback Android', serif` | Reading |
| `--sans` | `'Barlow', 'Barlow Rupee', 'Barlow Fallback', sans-serif` | Controls, readouts, meta line |
| `--sans-semi` | `'Barlow Semi Condensed', 'Barlow Semi Condensed Rupee', 'Barlow Semi Condensed Fallback', sans-serif` | Section headings, figure titles, drawing labels |
| `--sans-condensed` | `'Barlow Condensed', 'Barlow Condensed Fallback', sans-serif` | Essay and contents titles |
| `--type-title` | `600 2.75rem / 2.875rem var(--sans-condensed)`; `600 2.125rem / 2.25rem var(--sans-condensed)` | Essay title |
| `--type-entry` | `600 2.125rem / 2.25rem var(--sans-condensed)`; `600 1.75rem / 2rem var(--sans-condensed)` | Contents entry |
| `--type-section` | `600 1.625rem / 1.875rem var(--sans-semi)` | Section heading, link to the next essay |
| `--type-body` | `400 1.1875rem / 1.875rem var(--serif)`; `400 1.125rem / 1.8125rem var(--serif)` | Prose |
| `--type-note` | `400 0.9375rem / 1.375rem var(--serif)` | Margin note, sources |
| `--type-caption` | `italic 400 1rem / 1.5rem var(--serif)` | Figure caption |
| `--type-figure` | `600 1.0625rem / 1.375rem var(--sans-semi)` | Figure title, site name, large label |
| `--type-label` | `500 0.8125rem / 1rem var(--sans-semi)` | Drawing label, balloon, key |
| `--type-readout` | `600 1.0625rem / 1.5rem var(--sans)` | Readout value |
| `--type-control` | `500 0.9375rem / 1.25rem var(--sans)` | Control label, meta line, header |
| `--type-field` | `500 1rem / 1.5rem var(--sans)` | What a reader types |
| `--type-share` | `600 3rem / 3rem var(--sans-condensed)` | Title on a share image |
| `--s1` | `8px` | 8 px step |
| `--s2` | `16px` | 16 px step |
| `--s3` | `24px` | 24 px, between paragraphs |
| `--s4` | `32px` | 32 px step |
| `--s6` | `48px` | 48 px, around figures and sections |
| `--s8` | `64px` | 64 px, page top and bottom |
| `--page` | `880px` | Full block and figures from 1100 px |
| `--column` | `620px` | Prose column |
| `--margin` | `240px` | Margin column and readouts |
| `--gutter` | `20px` | Between the two columns |
| `--edge` | `16px` | Side padding under 700 px |
| `--touch` | `44px` | Smallest touch target |
| `--scroll-room` | `52px` | Between the edge of the window and a control that Tab has brought in: the height of a control and its ring |
| `--theme-width` | `5.5rem` | Width of the theme select, so the header never moves |
| `--control-least` | `230px` | Least width of a column of controls |
| `--option` | `6.5rem` | Most that one of four or five options takes |
| `--radius` | `2px` | Corners of controls |
| `--line-object` | `1.5px` | Object lines, the rule above a figure, outlines round yellow |
| `--line-detail` | `1px` | Detail, context, past and route lines, control borders |
| `--line-fine` | `0.5px` | Stage grid and light rules |
| `--line-ring` | `3px` | Focus ring |
| `--rule-heavy` | `var(--line-object) solid var(--ink)` | Rule above a figure; 2 px on a low-resolution screen |
| `--rule` | `var(--line-fine) solid var(--ink)` | Light rules: below a figure, under the header, between contents rows; 1 px at half strength on a low-resolution screen |
| `--grid-line` | `var(--grid) var(--line-fine), transparent 0` | One line of the stage grid, as gradient stops; softened on a low-resolution screen |
| `--line-link` | `0.14em` | Distance from a link to its underline |
| `--dash-past` | `4 3` | Past or hidden |
| `--dash-route` | `10 3 2 3` | Path or route |
| `--balloon` | `18px` | Balloon |
| `--balloon-wide` | `22px` | Balloon with two digits |
| `--leader-dot` | `5px` | End of a leader on an area |
| `--dot-1`, `--dot-2`, `--dot-3` | `2.5px`, `3px`, `4px` | Smaller dots, for crowds and readings |
| `--arrow` | `6px` | One stroke of an arrowhead |
| `--thumb` | `24px` | Slider and switch thumb |
| `--tick` | `6px` | Tick on a slider |
| `--stage-width` | `880` | Width of a layout's viewBox |
| `--stage-height` | `400` | Height of a layout's viewBox |
| `--stage-min` | `300px` | Least stage height on a phone |
| `--stage-max` | `480px` | Most width of the narrow drawing |
| `--t-quick` | `120ms` | Acknowledging input; 0 with reduced motion |
| `--t-move` | `240ms` | Settling into place; 0 with reduced motion |
| `--t-travel` | `600ms` | One hop in a flow; 0 with reduced motion |
| `--t-pass` | `400ms` | The front across one stage; 0 with reduced motion, like the next five |
| `--t-lag` | `90ms` | From one plate to the next |
| `--t-spot` | `560ms` | When the yellow lands |
| `--t-nudge` | `700ms` | A handle's small move, out and back |
| `--t-wait` | `1200ms` | Before the first small move |
| `--t-wait-again` | `5000ms` | Before the second |
| `--ease` | `cubic-bezier(0.2, 0, 0, 1)` | What settles |
| `--ease-pass` | `linear` | The front |
| `--register` | `4px` | How far out of register a plate lands |
| `--nudge` | `10px` | How far the small move goes |
| `--play-step` | `1500ms` | How long Play stays on a step. Reduced motion leaves it alone |
