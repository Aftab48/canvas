# Handover

Last updated 30 December 2026, after essays 6 and 7.

## What is live

- https://canvas.aftabalam.tech serves the site over HTTPS: the contents page, which opens on a QR code you can scratch; essay 1, "How a QR code survives damage", at `/qr-code` with its seven figures; essay 2, "How a UPI payment travels", at `/upi-payment` with its six; essay 3, "How your phone finds you", at `/phone-location` with its seven; essay 4, "How a blood request finds a donor", at `/blood-donor` with its seven; essay 5, "How a phone decides to ring", at `/phone-ring` with its six; essay 6, "How a waitlisted train ticket gets confirmed", at `/train-ticket` with its seven; essay 7, "How a lift decides where to stop", at `/lift` with its seven; the about page; the RSS feed at `/feed.xml`; the sitemap and `robots.txt`.
- The repository is public at https://github.com/Aftab48/canvas.
- The Vercel project `canvas`, in the team "Aftab Alam's projects", is connected to the repository and deploys `main` on every push. No other branch deploys (`git.deploymentEnabled` in `vercel.json`), because a build for each push of a work branch ate into the plan's limits. Only the `canvas` subdomain was added; no other domain, project or DNS record was touched.
- CI runs on every push: lint, typecheck, unit tests, the live build, end-to-end tests in five browser set-ups, and the JavaScript budgets. The browser tests are shared out over four runners.

## What is not live

Nothing. All seven essays are published. You asked for the last two on 30 December ("make 2 new blogs. ill let you decide the details"), so their subjects were chosen by the build.

The animation you asked for on 25 December ("proper animations to all") is live for all the essays and the pages. Three designs were tried, and this is the one in which every drawing is printed: `docs/DESIGN.md`, "Motion", says what moves and what never does.

## The quality bar, run again on all seven

On 30 December 2026, against the live site:

| Check | Result |
| --- | --- |
| Largest paint on a slow phone line (1.6 Mbit/s, 150 ms, processor slowed four times) | 0.8 s for the contents page and the about page, 1.0 to 1.1 s for the essays. The budget is 2.0 s |
| Layout shift while loading | 0.0002 at most |
| JavaScript, gzipped | 71 to 73 kB of the shell's 90. The heaviest figure, essay 5's figure 6, has 38.5 kB of its 40 |
| Keyboard, on a phone's width | Tab reaches all 245 controls. All 63 handles and sliders answer the arrow keys, apart from a ticket in essay 6 that no berth has room for, which is refused |
| Reduced motion | Nothing runs by itself |
| JavaScript off | All 47 figures show their drawing and caption, and no dead control |
| Chromium, Firefox and WebKit | All 47 figures wake in each, and the console stays silent |
| Links to figures, titles, descriptions, share images | All in place. The images are 1200 by 630 |
| Source links | All 31 of essays 6 and 7 answer. Of the other 89, checked on 29 December, 83 did. Six refuse an automated request: three pages of NPCI, GPS World, the US Coast Guard's GPS questions and the GLONASS status page. They were read when they were cited |

Every push also runs about 2,050 unit tests and 2,900 browser tests.

Known and left alone: with the browser's text at one and a half times its size or more, some labels inside the drawings touch or are cut at the edge on a phone. The words under the figure say the same. With a mouse, the focus ring shows round whatever is being dragged.

## What failed

Nothing is blocked. One thing is not proven, and twelve did not work as expected and were dealt with.

**Not proven: how fast a figure answers a finger.** The budget is 50 ms from input to paint on a mid-range Android phone. Nobody had a phone, so it was measured in Chromium at 360 px with touch and the processor slowed four times. A drag or a slider answers in 36 to 48 ms at the median, inside the budget. The slowest one in twenty take 51 to 70 ms. Taps and typing are slower, 43 to 84 ms at the median. A page with one empty box takes 27 to 29 ms in the same test, so the test itself leaves little room. Since then a change to the kit has cut the painting that follows a touch by 37 to 64% in eight test gestures, and it turned out that about 13 ms of every touch in this test belongs to the test and not to the page. The animations cost a little of that again. On 28 December, with the machine a quarter busy, a tap on essay 1's figure 4 took 48 ms at the median with them and 36 without, and a drag on figure 1 took 30 and 29. A measurement on a real phone would settle it.

What did not work as expected:

1. **Next.js alone cannot meet the 90 kB budget.** A page built by Next.js 16 loads 137 kB of gzipped JavaScript before any figure, almost all of it the framework's own client code. Next.js still writes the static pages, but a step after the build (`scripts/islands.mjs`) removes its scripts, and each figure wakes up as its own React root when it comes within a screen of the reader. The shell is now 70.3 kB.
2. **Safari's engine left short pages blank until the scripts arrived.** With twelve fonts declared and a script still loading, WebKit drew nothing on the contents page. The shell now starts from a small inline script, and a test holds the scripts back and checks that the page is drawn.
3. **The first CI run timed out** installing browser packages on GitHub's Ubuntu 26.04 image. CI now runs in Playwright's own container image.
4. **Chromium on Linux gave tabular figures unequal widths**, because it rounded each digit separately. One line of CSS fixes it.
5. **The kit's first build passed its own tests and still had faults that only showed in use.** A second agent used it by hand in three browser engines and found five that would have reached readers: a swipe that scrolled the page also moved a slider, tapping Reset made the page jump, a second finger on the screen stopped every drag, a defined word was too small to tap, and a vertical handle told a screen reader its value backwards. A third agent read the kit against all 33 figure plans and found eleven things the plans needed that it could not do. All are fixed, each with a test.
6. **The plans for the figures were wrong in 37 places.** Before any figure was drawn, a test file for each essay worked out every number its plan stated from the library itself. Captions that would have been false, a replay that ran one step too far and a default that could not happen were all caught there.
7. **Every figure of essay 1 had faults that its own builder's tests passed.** A second agent used each one by hand in three browser engines. Among what they found: captions that were false in some states, a caret that jumped to the end of a text field whenever a phone put in a curly apostrophe, letters lost when typing into a full field, a page that jumped by 32 px on larger phones, and a source link too small to tap. All are fixed, each with a test.
8. **ISO's page for the QR standard refuses every automated request.** The essay cites the publisher's own preview of the 2024 edition, which was read, and says that its numbers follow the 2006 edition.
9. **The brief for essay 2 had the PIN's journey wrong.** It expected a sealed box that nobody can open between the phone and the bank. NPCI's published guidelines say that the switch in the middle opens it and locks it again for your bank, so figure 4 shows that. No public document says whether your app is told the shop's account number, or what the shop's speaker listens to; the figures say "Not documented" there, and the essay doesn't guess.
10. **With a mouse, a drag could stick in Safari and fail in Firefox.** A drag on a handle also selected the words around the figure, and the next drag took hold of that selection instead. The last review of essay 4 found it, in essays that were already live. One line in the kit's handle stops it, and a test in every engine keeps it stopped.
11. **On a slow phone a name could part from the thing it names.** When a frame took longer than 80 ms, a label in a figure that was settling started a movement of its own and stood up to 260 px off for a frame or two. A test of essay 6 failed once in ten runs on GitHub and led to it. The fault was in the kit, so every essay had it. It is fixed there, and a test holds frames up on purpose.
12. **Shared words travelled with every figure.** The words that several figures of an essay use were packed into the script of every figure on the site, which took essay 5's figure 6 over its budget. One option of the step after the build drops what a figure doesn't use.

## What the owner must do next

These are yours. The first two can start now.

1. Reader tests: five people outside the project for essay 1, reading on a phone, and three for each later essay. All the later ones are ready for them too.
2. Read the prose and edit it into your own voice. Essay 1 and the about page are agent drafts that you have not edited. In essay 1 the editor marked these for you: the opening shop sticker is a scene and not a sourced fact, so your own memory of one would be better; "the code is dead" and "this page's reader is stuck" are its two most informal phrases; mowing a lawn and dealing cards are the writer's comparisons; "to find the pattern least likely to turn up by accident" paraphrases Denso Wave, which says the ratio least used in printed matter; and "Denso Wave asks for care" could be made stronger or weaker.
   In essay 3 the editor marked these for you. A written reply to the Lok Sabha of July 2026 says that NavIC was down to three working satellites, one short of a position. ISRO's own pages don't say so, and the essay follows ISRO; if you are happy to rest on the reply, it is the stronger story, and `FACTS.md`, V2c, has the source. The 17 metres for towns rest on one slide of 2015, and you may want to say that newer phones could do better. "The third gives the game away" and "the length of a large car" are the writer's.

   In essay 4, check that "which I built to connect hospitals with blood donors" says it the way you would; it is the only "I" in the essay. "Just ten minutes or so" and "an hour" come from the defaults in Haemologix's public code, and you know whether the live settings differ. "No published rate turned up that was good enough to use" could give way to a real figure if you have one. The editor was least sure of "held up by nothing but the wait" and "which is why hospitals usually avoid it".

   In essay 5 the phrases that the editor thinks are least like you are "It looks at 7 days of behaviour; no page says how many is too many", "a thumb tends to skid past 22:58", "So three parties have a say" and "All this may seem odd for an app whose job is to ring". The last section says that an AI model judges urgency, as Pager's README does; cut it if you'd rather not mention it. "Waits 2 min 20 s" leaves out that the time runs from the start of the try.

   In essay 6 the editor was least sure that a friend would say "the rule from figure 1 passed Bashir over" and "you won't find it on any of the official pages listed below". The page's own rule is called a "rule" at figure 1 and a "guess" at figure 7, on purpose; pick one if it jars. The essay doesn't end by telling the reader whether they'll get a berth, only what the ticket leaves out, so see whether it feels finished.

   In essay 7 the doubtful ones are "with the first two along for the ride" and "from where they stood nothing was the matter". Nobody timed a real lift. If you take a stopwatch to the one in your building, how long a stop costs there would make a good sentence beside the model's 11 seconds, and only you can write it. The essay is at the top of its 12 minutes, so whoever adds a sentence has to take one out.


3. Nothing more for essay 4's medicine: you confirmed its medical review on 29 December 2026, and it was published that day. Nobody told the build who reviewed it, and the site makes no claim about a review. If any of the thirteen sentences in [MEDICAL-REVIEW.md](MEDICAL-REVIEW.md) changes later, have it looked at again. That page also says how to take the essay down with one word.
4. Add the link to Canvas from the portfolio.
5. Check the site on a real iPhone and a real Android phone, once with VoiceOver or TalkBack on. The build tests in emulated browsers only, its Safari is Playwright's WebKit build, and no screen reader or phone keyboard was tried. Three things to judge there: whether a drag keeps up with your finger (see "What failed"); typing in figure 3 of essay 1 with your phone's own keyboard; and Reset, which moves the focus to a figure's first control, as the spec asks, so that in figure 3 a phone will open its keyboard.
6. For essay 5, press Pager's test call on your phone and compare. Nothing about Android was tried on one; the essay says so, and rests on Android's pages and published code. The most useful first:
   - Locked, with Do Not Disturb on, before and after you let Pager through. Figure 1 says silence, then a full-screen ring. That the call screen stays hidden rests on Android's code and not on a guide.
   - In Battery Saver, with Pager exempt from battery limits and then not. The first is inferred, and no page covers the second.
   - On silent and on vibrate. The essay says that the call screen "should" still light up.
   - Locked, with the full-screen permission turned off. The pages say a banner for 60 seconds.
   - Left still and unplugged overnight. The essay says that an urgent push may wake it.

   Android 18 was in beta in December 2026. Check the essay again when it ships.
7. If you have a waitlisted ticket some day, compare its booking status and current status with figure 1 of essay 6. Nobody followed a real one for the build.
8. Open https://www.iso.org/standard/83389.html yourself. If it is the page for ISO/IEC 18004:2024, you may prefer it to the preview that essay 1 cites as its first source.

## Where the build departs from the spec

The design departures, each with its reason, are in [DESIGN.md](DESIGN.md). The places where the sources contradict the spec's essay briefs are in [FACTS.md](FACTS.md); the essays follow the sources. These decisions are worth your eye:

- The blueprint theme's ground is `#123A66`, lighter than the spec's `#12294A`, which looked like an ordinary dark mode on pages without a drawing.
- Essay 4's one-line promise becomes "Who can give to whom, and why so few can be asked". The spec's "how fast can they be found" promises a speed the essay never measures.
- The spec's core lines for essays 1 and 2 turned out to be wrong as written. Single squares inside a corner marker do matter, and "Paid" does not mean that every party agreed. The essays use corrected lines.
- The about page says who made the site and how a figure works, and nothing about how the site was built, as you asked on 25 December.
- The spec's order inside an essay is figures in reading order, then prose. To get essay 1 out sooner, figures 4 to 7 were built at the same time on separate branches and the prose was drafted beside them. The edit and the fact check waited until every figure existed, and checked each paragraph against its figure.
- A link inside a sentence is as tall as its line, 27 to 28 px, on the about page. The spec's 44 px for touch targets has no exception; the accessibility guidelines have one for links in a sentence. Everything else a finger can press is 44 px or more.
- Essays 6 and 7 aren't in the spec. They follow its template and its quality bar, from briefs that were written after the research. Indian Railways doesn't publish how a berth is picked or whether the waiting list skips somebody who doesn't fit, so essay 6 says each time which rules are its own, and its last figure lets the reader switch the main one off. Essay 7 describes no lift on sale today, because no maker was found to publish its rules.
- Figure 3 of essay 1 gives a verdict at every step ("Cannot be read yet" until the last), where the plan showed one only at the end.

## Where the build stands

| Phase | State |
| --- | --- |
| 0. Foundations | Done and merged. Live |
| 1. Kit and QR library | Done and merged |
| 2. Essay 1 and launch | Done and merged. Live. How fast it answers a finger on a real phone is not proven (see "What failed") |
| 3. Essay 2 | Done and merged. Live |
| 4. Essay 3 | Done and merged. Live |
| 5. Essay 4 | Done and merged. Live, since the owner confirmed its medical review |
| 6. Essay 5 | Done and merged. Live |
| 7. Finish | Done. Share images, feed, sitemap and links between the essays are live, and the quality bar was run again on the five essays of the spec |
| 8. Essay 6 | Done and merged. Live |
| 9. Essay 7 | Done and merged. Live |

## Picking it up later

The build is finished, so what follows is upkeep. Work on a branch, push it, and let CI run lint, types, unit tests, the build, the browser tests and the budgets, which takes about ten minutes. Merge to `main` when it is green; `main` deploys by itself in under a minute. Every push to `main` is a build on Vercel, so push it once, when there is something to publish, with its documents in the same push.

- **Facts with a date.** Essay 2's UPI figures and rules, essay 3's count of satellites and the state of NavIC, essay 5's Android 17, and essay 6's chart times, clerkage and quota codes will age first. The first chart's hours have changed several times since July 2025, and a new reservation system is taking over. [FACTS.md](FACTS.md) says where each came from. When you check them again, change `factsChecked` in the essay's `meta.ts`.
- **A new essay** is a folder in `content/`, a library in `lib/` and a line in `content/index.ts`. `kit/README.md` says how to build a figure.
- **Taking an essay down** is one word: `status: 'unlisted'` in its `meta.ts`.

On the machine that ran the build, `.local/` holds what it worked from: the spec (`SPEC.md`), the brief given to every agent (`BRIEF.md`), the research notes behind `FACTS.md` (`research/`), a reviewed plan for every figure (`plans/`) and a summary of each library's interface (`api/`). Git ignores the folder on purpose. The Vercel command line is logged out on that machine; the project and domain were set up through Vercel's connector.
