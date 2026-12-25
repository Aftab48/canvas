# Handover

Last updated 25 December 2026, part-way through phase 0.

## What is live

Nothing yet. The repository is public at https://github.com/Aftab48/canvas and holds a README, the licence and this note. https://canvas.aftabalam.tech does not serve the site so far.

## What is not live

All five essays, the contents page and the about page. The Vercel project and the subdomain are not set up yet either; they come at the end of phase 0, once `main` has something that builds.

## What failed

Nothing so far.

## What the owner must do next

Nothing yet. This section fills in as the build finds steps only a person can take.

## Where the build stands

| Phase | State |
| --- | --- |
| 0. Foundations | In progress on the branch `phase-0-foundations` |
| 1. Kit and QR library | Not started |
| 2. Essay 1 and launch | Not started |
| 3. Essay 2 | Not started |
| 4. Essay 3 | Not started |
| 5. Essay 4 | Not started |
| 6. Essay 5 | Not started |
| 7. Finish | Not started |

## Resuming in a new session

Each phase is built on its own branch and merged into `main` only when its gate passes, so `main` always deploys. To pick the work up again, read this file, check which phase branch is ahead of `main`, and carry on from the first phase in the table that is not marked done.

The spec the build follows is the owner's document "Interactive explainers: spec and design guide". A copy sits in `.local/SPEC.md` on the machine that ran the build, together with the working notes behind `docs/FACTS.md`. That folder is ignored by git on purpose.
