# Design research

Canvas starts from a direction the spec already gives: ink line drawings with numbered callouts on drafting paper, which turn into a blueprint in the dark theme. Before anybody styled a component, that direction had to survive a look at real work. Twenty-seven references follow, from the three places the spec names. Each one was opened in a browser on 25 December 2026, at 1280 pixels wide and, for the websites, usually at 360 as well.

Sizes and colours quoted here come from computed styles or from the pixels of a scan. Scans thicken thin lines, so read a ratio taken from print as right to about one part in five.

The short version: the manual look is taken. One site already calls itself a reference manual and draws beautifully, and a Dribbble project already pairs black outlines with a single yellow. What nobody has done is let the reader's hand decide where the colour goes.

## Design galleries

### Making Software

[makingsoftware.com](https://www.makingsoftware.com/), found on [Httpster](https://httpster.net/website/makingsoftware/); its chapters on [touch screens](https://www.makingsoftware.com/chapters/touch-screens) and QR codes were opened too.

This is the nearest neighbour Canvas has, and the reason half the decisions below exist: one blue draws every outline, leader and label, so an exploded floppy disk 775 px wide still reads as a single drawing.

- **Taken:** the grid as the only frame. Its dots stop where the figure stops, which marks the area without a box.
- **Avoided:** labels that belong to the picture. They're 8 px capitals on a desktop and shrink to about 3.4 px on a phone, where a sideways "FIG_007" tab also covers the start of the word "Actuator".

### Instructions / Hardware, by Julian Burford

[Dribbble](https://dribbble.com/shots/27353505-Instructions-Hardware), from a search for "instruction manual".

Thin black outlines, one grey and one yellow tell you which part each step is about, without a word of explanation.

- **Taken:** yellow always sits inside a dark outline, and leaders bend once at 45 degrees before running level to the label.
- **Avoided:** yellow as a standing highlight. Sockets, plugs and screws are all yellow at once here because the illustrator picked them, so the colour stops saying anything.

### Minimalist Assembly Manual, by Chayanuch Thitichayaporn

[Dribbble](https://dribbble.com/shots/27489117-Minimalist-Assembly-Manual-Axonometric-Diagram-Study), same search.

Two line weights and a woven texture do all the work with no colour, and the mat keeps one angle through every folding step.

- **Taken:** a fixed viewpoint. An object that appears in several figures keeps its angle and proportions, so any difference between two drawings means something.
- **Avoided:** parts lettered A to F with their names in a block far off to the right, and step titles set in capitals along a slope.

### Ordivalabs, by Samuel Oktavianus

[Dribbble](https://dribbble.com/shots/27819632-ordivalabs-Biotech-Automated-Laboratory-Website-Hero-UI), from a search for "blueprint website".

The layers of a lab tray lift apart along one vertical axis with the middle tray tinted, and their order is clear before you read any text.

- **Taken:** that single axis, for the few figures whose point is what sits on top of what.
- **Avoided:** construction lines that measure nothing. Its guides, nodes and small circles point at no part and give no dimension. It's also a sample of what "blueprint" means on Dribbble this year, which is saturated blue (`#2455F6`), white, pink and monospace capitals.

### How F1 has evolved since 1950, by ESPN

[ESPN](https://www.espn.com/espn/feature/story?id=43832710), found on [Awwwards](https://www.awwwards.com/sites/how-f1-has-evolved-since-1950).

One weight chart comes back beside each car on the same axis from 1950 to 2025, so you learn the chart once and afterwards read only the new point.

- **Taken:** the measurement drawn on the object. "Body width" runs its arrows and "-100mm" straight across the car.
- **Avoided:** hijacked scrolling. The page is 60,000 px tall and moves sideways as you go down, and on a phone that kept stopping halfway through a column of text.

### Never Just a Building, by Zeitler Design

[neverjustabuilding.org](https://neverjustabuilding.org/), found on [Awwwards](https://www.awwwards.com/sites/never-just-a-building).

Its quiet middle section gives each finding one figure, one short paragraph and one dot chart, with the uncertain part of a range drawn as dimmer dots in the same bar.

- **Taken:** uncertainty drawn in the same marks as the certain part, only lighter. The essay on phone location will need it.
- **Avoided:** thousands of glowing dots drifting behind the paragraphs, on a near-black page with one bright accent.

### Four Hundred Meters on Mars, by Anthropic

[anthropic.com](https://www.anthropic.com/features/claude-on-mars), found on [Awwwards](https://www.awwwards.com/sites/claude-on-mars).

The reading column holds steady at 640 px of 19/29 px serif while photographs break out around it, so the text always resumes on the same left edge.

- **Taken:** confirmation. Canvas had settled on 19/30 in a 620 px column, and here is a finished page within a pixel or so of that, light text on dark included.
- **Avoided:** 120 px capitals, and pull quotes that repeat the paragraph above them. Each takes a whole screen.

### Impossible Toronto: On the Courtyard, by the Neptis Foundation

[neptis.org](https://neptis.org/impossible-toronto/on-the-courtyard/), found on [Siteinspire](https://www.siteinspire.com/website/13504-impossible-toronto).

Body text and subheads share one 16 px size and differ only in weight, leaving the columns and thin rules to carry the hierarchy.

- **Taken:** its "Matrix of impossibilities" as the model for the contents page: aligned columns, a rule between rows, no boxes, sentence case.
- **Avoided:** 16/19.5 px paragraphs. They look dense after two screens.

## Interactive explainers

### Bartosz Ciechanowski

[GPS](https://ciechanow.ski/gps/) and [Mechanical Watch](https://ciechanow.ski/mechanical-watch/).

Every part has one colour, and its name in the sentence wears the same colour, so the prose does the labelling and most drawings need no labels at all.

- **Taken:** two linked views of one thing. You drag a figure across a slab of ground on the left, and the circle of possible positions on the right grows while you're still dragging.
- **Avoided:** controls that don't say what they are. The slider under the coiled spring has no name, value or unit, and it's a plain `div` that a keyboard can't reach.

### The Pudding, the pi story

[pudding.cool](https://pudding.cool/2026/11/pi).

A strip of pi's digits above the walking figure moves one place per step and marks the current digit in the same red as the walker's feet, so cause and effect stay tied together.

- **Taken:** the input strip. Where a figure eats data, such as bits or messages, the row of data sits beside the drawing with the live item marked in both.
- **Avoided:** an empty first state. Until you press Play the main figure is 800 px of white with one small man in it.

### Distill, "Why Momentum Really Works"

[distill.pub](https://distill.pub/2017/momentum/).

It spends its only saturated colour, one orange, on the handle, the path the handle produces and both slider knobs, and you know what to drag before reading a word.

- **Taken:** that discipline, and a first state that's already finished. The path is drawn from start to solution when the page opens.
- **Avoided:** a layout fixed at 1080 px. On a phone the whole page shrinks until the 20 px body text is about 6 px.

### Red Blob Games

[Hexagonal Grids](https://www.redblobgames.com/grids/hexagons/) and [Introduction to A*](https://www.redblobgames.com/pathfinding/a-star/introduction.html).

Pieces of the drawing appear in the sentence: a blue-outlined tile stands next to the word "frontier", a dotted green one next to "neighbors".

- **Taken:** the mark from the drawing, printed at text size beside its name in the prose. Canvas does it with the numbered balloon, which costs no colour.
- **Avoided:** figures that hold no space for themselves. With JavaScript off they vanish without leaving a gap, so on a slow connection the text has to jump when they arrive.

### Nicky Case, The Evolution of Trust

[ncase.me/trust](https://ncase.me/trust/).

One machine stays at the same spot on screen while the sentence above it and the choices below it change, and its payoff grid fills in only for outcomes you've already met.

- **Taken:** a drawing that keeps its place through a sequence and leaves the finished steps visible.
- **Avoided:** a 980 px scene scaled down to fit a phone, which makes the Play button roughly 72 by 20 px.

### Josh Comeau, An Interactive Guide to CSS Grid

[joshwcomeau.com](https://www.joshwcomeau.com/css/interactive-guide-to-grid/).

It has the best-labelled slider of the lot, with its name on the left, its live value on the right and the track underneath.

- **Taken:** the default state rendered into the HTML. With JavaScript off, the slider, its value and the drawing are all still there. Of the six sites opened that way, this was the only one to manage it.
- **Avoided:** the dark rounded panel around the figure. It reads as an app embedded in a blog, and most coding blogs have one.

### samwho.dev

[Load Balancing](https://samwho.dev/load-balancing/) and [Big O](https://samwho.dev/big-o/).

Each noun carries a tiny swatch of the thing it names, square for a server and round for a request, so shape tells them apart as well as colour.

- **Taken:** the redraw for narrow screens. Five servers that fill 480 px on a desktop close up to 328 px, while the servers, the knob and the buttons keep their size.
- **Avoided:** naming a part by its shade. The text says darker servers are more powerful, and in the dark theme the strongest one is the one that nearly disappears. Canvas's prose says "hatched", "dashed" or a balloon number.

### Bret Victor, Up and Down the Ladder of Abstraction

[worrydream.com](https://worrydream.com/LadderOfAbstraction/).

The slider for the turning rate sits on the same line as the rule it changes, so there's no separate control panel to match up with the drawing.

- **Taken:** every outcome drawn at once in thin pale lines, with the current one picked out over them.
- **Avoided:** instructions tied to a mouse, such as "mouse over the lower plot", on a page with no phone layout.

### Jez Swanson, An Interactive Introduction to Fourier Transforms

[jezzamon.com](https://www.jezzamon.com/fourier/).

A square wave sits at the top of the frame with the sine waves that make it up below, one per row, so the sum and its parts share a screen without any words in the drawing.

- **Taken:** a whole stacked above its parts on one shared horizontal scale.
- **Avoided:** loops that run while you're trying to read the paragraph next to them.

## Print and drafting

### F-1 Rocket Engine, Illustrated Parts Breakdown (Rocketdyne, 1972)

[Internet Archive, leaf 37](https://archive.org/details/r-3896-4-f-1-rocket-engine-illustrated-parts-breakdown-20-apr-72/page/n37/mode/1up).

Around seventy index numbers fit round two exploded assemblies, because most leaders run straight across or straight down and each number sits at the end of its own line.

- **Taken:** the order that comes from limiting leaders to a couple of angles. Canvas allows 0 and 45 degrees.
- **Avoided:** a key that starts two pages after its drawing. In Canvas the key is directly under the stage.

### Tektronix 465 Oscilloscope manual (1974)

[Internet Archive, leaf 9](https://archive.org/details/tektronix-465-instruction-manual/page/n9/mode/1up).

Ten numbered balloons stand in a column beside the front panel while the key begins on the facing half of the page, so you read items 1 to 4 with the picture in view.

- **Taken:** the balloon itself, whose numeral is 0.54 of the disc, and the filled dot that ends each leader exactly on the knob it means.
- **Avoided:** body text full of control names in capitals.

### Apollo Operations Handbook, Lunar Module (NASA, revised 1971)

[Internet Archive, leaf 18](https://archive.org/details/apollo-operations-handbook-lunar-module-vol-1-apr-71/page/n18/mode/1up).

Figure 1-3 gives three flat views with every measurement written into a break in its own dimension line.

- **Taken:** that dimension line, along with what it does when the gap gets too small for it (2.70 inches, on this sheet): the arrows flip outside and point in.
- **Avoided:** leaders at whatever slope was free. Figure 1-2 has more than twenty, and the long ones cross the landing gear.

### US Patent 5,726,435, the QR code (filed 1995)

[Google Patents](https://patents.google.com/patent/US5726435).

Its second figure draws three scan lines through one corner square and, beside each, the signal it produces with 1 1 3 1 1 written underneath, so you can see that direction doesn't matter.

- **Taken:** the pairing of a scan line with its trace, for the first essay.
- **Avoided:** wavy hand-drawn lead lines, which would look like a mistake next to straight ones.

### USS Texas, second deck casemate, blueprint (Navy Yard Norfolk, 1925)

[Wikimedia Commons](https://commons.wikimedia.org/wiki/File:2ND_DECK_CASEMATE,_ADDITIONAL_DECK_PROTECTION,_3_DEC._1925.jpg).

Strong pale lines carry the new plating, and a thinner, bluer set drops back behind them for the parts that were already there. The only other colour on the sheet is crayon, added later by hand.

- **Taken:** the two tones. Whatever a figure is about gets full ink, and its surroundings step back to a quieter line.
- **Avoided:** creases, stains and mottled ground. Those are damage, and imitating them would be decoration.

### Waterway connecting Puget Sound with Lakes Union and Washington, sheet 7 (Seattle, 1904)

[Wikimedia Commons](<https://commons.wikimedia.org/wiki/File:Waterway_Connecting_Puget_Sound_with_Lakes_Union_and_Washington,_sheet_7,_November_1904_(MOHAI_13406).jpg>).

Five kinds of line stay distinct in a single white on one dark blue.

- **Taken:** proof that a very dark blueprint is authentic. This ground is `#16104C`, as dark as the one Canvas uses.
- **Avoided:** place names spread letter by letter over the map, so that "Ballard" takes seven glances.

### Pine Brook Bridge, bottom chord exploded (Historic American Engineering Record, 2003)

[Wikimedia Commons](<https://commons.wikimedia.org/wiki/File:Bottom_Chord_Exploded-Component_Parts_-_Pine_Brook_Bridge,_Spanning_Pine_Brook_on_Town_Highway_3,_Fayston,_Washington_County,_VT_HAER_VT-37_(sheet_4_of_7).png>).

It sets explanations in an upper and lower case serif and keeps drafting letters for the title strip, which tells you at once which words explain and which ones file the sheet.

- **Taken:** two kinds of lettering for two jobs. Canvas uses Literata for reading and Barlow for everything drawn or operated.
- **Avoided:** leaders that stop in empty space, short of the part they name.

### Blueprint Reading and Sketching (US Navy training course, 1994)

[Internet Archive, leaf 19](https://archive.org/details/US_Navy_Training_Course_-_Blueprint_Reading_and_Sketching/page/n19/mode/1up).

A table puts each type of line next to a tiny drawing that uses it, so "phantom line" is explained by a lever shown in its second position.

- **Taken:** a separate line for the path something moves along, instead of making one dash mean everything.
- **Avoided:** naming thirteen line types. Nobody will learn thirteen, and Canvas stops at three dash meanings.

### ISO 128-20:1996 and ISO 3098-0:1997, lines and lettering

Read in the identical Indian Standard editions: [lines](https://archive.org/details/gov.in.is.10714.20.2001/page/n10/mode/1up) and [lettering](https://archive.org/details/gov.in.is.9609.0.2001/page/n10/mode/1up). Later editions exist; these two can be read in full.

Every length in the line standard is a multiple of the line's own width, so a pattern keeps its rhythm at any size.

- **Taken:** two rules. A line is black or white depending on its background, which is what the two themes do, and any other colour has to have its meaning explained. The lettering standard also defines lower case in full, so sentence case on a drawing isn't a modern affectation.
- **Avoided:** following the numbers to the letter. A dash 24 line-widths long suits a drawing board; on a phone a short edge would hold one dash and no pattern.

### Teenage Engineering online guides

[OP-1 layout](https://teenage.engineering/guides/op-1/original/layout) and [OP-XY hardware overview](https://teenage.engineering/guides/op-xy/hardware-overview).

One front-view line drawing is cropped again and again, so the volume knob in section 1.2 is recognisably the knob from the overview.

- **Taken:** the key under the OP-1: nineteen numbered lines in plain words, straight below the picture.
- **Avoided:** shrinking a wide drawing to fit a phone. The balloons are 23 px on a desktop and 6 px at 360.

## What keeps coming back

Small capitals in a monospace face are everywhere for labels: Making Software, Never Just a Building, Mars and Ordivalabs all have them. So is blue as the sign for "technical". Canvas refuses both, and sentence-case Barlow in dark ink is the first visible difference.

Working explainers tend to keep one warm colour for whatever you can touch (Distill's orange, samwho's amber, Red Blob's red). They also like a thin track with a big round knob centred under the drawing, and several put the figure in a rounded card.

Some habits matter more because of what they leave out:

- None of the working explainers numbers its figures. Making Software does, and its figures can't be operated.
- Five of the six opened with JavaScript switched off showed no drawing.
- Making Software, Distill, The Evolution of Trust, Bret Victor's essay and the OP-1 guide all shrink the desktop drawing on a phone, labels and all.
- Only Josh Comeau's and samwho's sites showed a dark theme in this check, and both swap the fills and keep the drawing. Neither treats dark as another way to draw.
- Ciechanowski, The Pudding and The Evolution of Trust open with something already moving.

Print has its own constants. A number on the drawing and a sentence in a key is one; a leader that ends in a dot when it points at an area is another.

## Four choices that make Canvas recognisable

Each of these has a close relative above. No reference has all four together, and that combination is what Canvas is betting on.

**Yellow follows the hand.** One signal yellow fills the thing you can grab and whatever your last action changed, always under an ink outline, and nothing else on a page at rest is saturated. The closest are Distill's single orange and the yellow in Instructions / Hardware. Distill's comes within a step of it, but keeps its orange on the whole path all the time, while the Dribbble yellow marks what the illustrator chose. Neither moves because you did something.

**One sheet, drawn twice.** Ink on drafting paper in the light theme, the same drawing in pale line on deep blue in the dark one, with hatching and dashes keeping their meaning in both. samwho and Josh Comeau have dark themes that recolour a card, and Making Software stayed blue on white when asked for one. The real precedent is print: the 1904 and 1925 sheets above.

**Balloons in the drawing, the key and the sentence.** Parts carry 18 px numbered balloons with a key under the stage, and the essay can print the same balloon beside the name of the part. Tektronix and Teenage Engineering supply the balloons; Red Blob Games and samwho supply the idea of a mark inside a sentence. Nobody here joins the two.

**Measurements drawn on the object.** A distance, a delay or a count along something is a dimension line on the drawing, with its value in a break in the line and arrows that flip outside when the gap gets short. The Apollo handbook and ESPN's cars do this on a still picture. In Canvas the line stretches while you drag.

Under all four sits the lettering: sentence-case Barlow for anything drawn or operated, Literata for reading.

## Considered and not taken

- **A round lens** that magnifies a detail, from Instructions / Hardware. Good on one figure, but as a device for the whole site it adds a line weight and a shape the reader has to learn.
- **Balloons and key lines that light each other up** on hover. Phones have no hover, and the effect would spend yellow on something nobody changed.
- **Dashed drawings for essays that aren't written yet** on the contents page. The word "Coming" already says it.
- **A title strip of filing facts** at the foot of each essay, from the Texas and Apollo sheets. The date and reading time under the title cover what a reader needs.
- **Zone numbers** in the corners of a drawing, from the F-1 book. Those help on a sheet with seventy parts, and Canvas figures will have a handful.
- **A slider drawn as a dimension line.** It would confuse a control with a measurement, so the slider is styled as a drafting scale and dimension lines stay on the drawing.
- **A lighter blueprint blue**, `#123A66`. `docs/DESIGN.md` records how the two looked side by side.

## Links

A script asked for all 38 links in this file on 25 December 2026, and 32 answered normally. The other six turn scripts away but open in a browser, which is how they were checked: both Making Software pages and Siteinspire answer 429 (too many requests), and the three Dribbble shots answer 202 before the page appears. If a link checker complains about those, open them by hand.
