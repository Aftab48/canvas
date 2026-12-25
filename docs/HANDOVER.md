# Handover

Last updated 25 December 2026, after phase 0.

## What is live

- https://canvas.aftabalam.tech serves the site over HTTPS. So far that is the contents page, listing the five essays as "Coming", and the not-found page.
- The repository is public at https://github.com/Aftab48/canvas.
- The Vercel project `canvas`, in the team "Aftab Alam's projects", is connected to the repository and deploys `main` on every push. Only the `canvas` subdomain was added; no other domain, project or DNS record was touched.
- CI runs on every push: lint, typecheck, unit tests, the live build, end-to-end tests in five browser set-ups, and the JavaScript budgets.

## What is not live

All five essays and the about page. Phase 1 (the figure kit) is being built on `phase-1-kit-qr`. The five libraries are finished and reviewed on their own branches, and every figure has a reviewed plan.

## What failed

Nothing is blocked. Four things did not work as expected and were dealt with:

1. **Next.js alone cannot meet the 90 kB budget.** A page built by Next.js 16 loads 137 kB of gzipped JavaScript before any figure, almost all of it the framework's own client code. Next.js still writes the static pages, but a step after the build (`scripts/islands.mjs`) removes its scripts, and each figure wakes up as its own React root when it comes within a screen of the reader. The shell is now 70.3 kB.
2. **Safari's engine left short pages blank until the scripts arrived.** With twelve fonts declared and a script still loading, WebKit drew nothing on the contents page. The shell now starts from a small inline script, and a test holds the scripts back and checks that the page is drawn.
3. **The first CI run timed out** installing browser packages on GitHub's Ubuntu 26.04 image. CI now runs in Playwright's own container image.
4. **Chromium on Linux gave tabular figures unequal widths**, because it rounded each digit separately. One line of CSS fixes it.

## What the owner must do next

Nothing is needed yet. These will stay on the list when the build ends:

1. Reader tests: three people outside the project for each essay, five for the first, reading on a phone.
2. Read the prose and edit it into your own voice. Every essay is an agent draft.
3. A medical review of essay 4. Until you confirm one, it stays off the contents page and out of search engines.
4. Add the link to Canvas from the portfolio.
5. Check the site on a real iPhone and a real Android phone. The build tests in emulated browsers only, and its Safari is Playwright's WebKit build.
6. For essay 5, press Pager's test call with the phone locked, in use, on Do Not Disturb and in Battery Saver, and compare what happens with figure 1. Nothing about Android was tried on a phone.

## Where the build departs from the spec

The design departures, each with its reason, are in [DESIGN.md](DESIGN.md). The places where the sources contradict the spec's essay briefs are in [FACTS.md](FACTS.md); the essays follow the sources. Three decisions are worth your eye:

- The blueprint theme's ground is `#123A66`, lighter than the spec's `#12294A`, which looked like an ordinary dark mode on pages without a drawing.
- Essay 4's one-line promise becomes "Who can give to whom, and why so few can be asked". The spec's "how fast can they be found" promises a speed the essay never measures.
- The spec's core lines for essays 1 and 2 turned out to be wrong as written. Single squares inside a corner marker do matter, and "Paid" does not mean that every party agreed. The essays use corrected lines.

## Where the build stands

| Phase | State |
| --- | --- |
| 0. Foundations | Done and merged. Live |
| 1. Kit and QR library | QR library done and reviewed. Kit being built on `phase-1-kit-qr` |
| 2. Essay 1 and launch | Planned. Not started |
| 3. Essay 2 | Library done on `phase-3-upi`. Figures planned |
| 4. Essay 3 | Library done on `phase-4-gps`. Figures planned |
| 5. Essay 4 | Library done on `phase-5-blood`. Figures planned |
| 6. Essay 5 | Library done on `phase-6-ring`. Figures planned |
| 7. Finish | Not started |

## Resuming in a new session

Each phase is built on its own branch and merged into `main` only when its gate passes, so `main` always deploys. To pick the work up again, read this file, list the branches (`git branch -a`) and the worktrees (`git worktree list`), and carry on from the first phase in the table that is not marked done.

On the machine that ran the build, each phase branch is checked out in its own folder under `.worktrees/`, and `.local/` holds what the build worked from: the spec (`SPEC.md`), the brief given to every agent (`BRIEF.md`), the research notes behind `FACTS.md` (`research/`), a reviewed plan for every figure (`plans/`) and a summary of each library's interface (`api/`). Both folders are ignored by git on purpose. The Vercel command line is logged out on that machine; the project and domain were set up through Vercel's connector.
