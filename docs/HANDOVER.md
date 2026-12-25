# Handover

Last updated 25 December 2026, during phase 0.

## What is live

Nothing yet. The repository is public at https://github.com/Aftab48/canvas. https://canvas.aftabalam.tech does not serve the site so far.

## What is not live

All five essays, the contents page and the about page. The Vercel project and the subdomain come at the end of phase 0, once `main` holds something that builds.

## What failed

Nothing has failed. One thing did not work as the spec assumed, and it changed how the site is built:

- **Next.js alone cannot meet the 90 kB budget.** A page built by Next.js 16 loads 137 kB of gzipped JavaScript before any figure, almost all of it the framework's own client runtime, and no supported option brings that down. So Next.js is kept as the generator of the static pages, a step after the build removes its scripts from them, and each figure hydrates as its own React root when it comes within a screen of the reader. A prototype of this measured 68 kB.

## What the owner must do next

Nothing yet. These are already known and will stay on the list at the end:

1. Reader tests: three people outside the project for each essay, five for the first, reading on a phone.
2. Read the prose and edit it into your own voice. Every essay is an agent draft.
3. A medical review of essay 4. Until you confirm one, it stays off the contents page and out of search engines.
4. Add the link to Canvas from the portfolio.
5. Check the site on a real iPhone and a real Android phone. The build can only test in emulated browsers.

## Where the build stands

| Phase | State |
| --- | --- |
| 0. Foundations | In progress. Scaffold done and reviewed. Islands build and shell styling under way |
| 1. Kit and QR library | QR library under way on `phase-1-kit-qr`. Kit not started |
| 2. Essay 1 and launch | Not started |
| 3. Essay 2 | Library under way on `phase-3-upi` |
| 4. Essay 3 | Library under way on `phase-4-gps` |
| 5. Essay 4 | Library under way on `phase-5-blood` |
| 6. Essay 5 | Library under way on `phase-6-ring` |
| 7. Finish | Not started |

The facts for all five essays have been checked against their sources. `docs/FACTS.md` records the result, including the places where the sources contradict the spec's briefs.

## Resuming in a new session

Each phase is built on its own branch and merged into `main` only when its gate passes, so `main` always deploys. To pick the work up again, read this file, list the branches (`git branch -a`) and the worktrees (`git worktree list`), and carry on from the first phase in the table that is not marked done.

On the machine that ran the build, each phase branch is checked out in its own folder under `.worktrees/`, and `.local/` holds the spec (`SPEC.md`), the brief given to every agent (`BRIEF.md`), the design decisions and the research notes behind `docs/FACTS.md`. Both folders are ignored by git on purpose.
