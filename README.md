# Canvas

Canvas is a small site of interactive explainers. Each essay takes one everyday system, such as a QR code or a UPI payment, and teaches it through figures you can touch: a code you can scratch until the decoder gives up, a payment you can break halfway. The figures run the real mechanism, so the QR figure holds a working encoder and decoder and the location figure a working position solver.

It lives at https://canvas.aftabalam.tech.

## The essays

| # | Essay | State |
| --- | --- | --- |
| 1 | [How a QR code survives damage](https://canvas.aftabalam.tech/qr-code) | Published |
| 2 | [How a UPI payment travels](https://canvas.aftabalam.tech/upi-payment) | Published |
| 3 | [How your phone finds you](https://canvas.aftabalam.tech/phone-location) | Published |
| 4 | [How a blood request finds a donor](https://canvas.aftabalam.tech/blood-donor) | Published |
| 5 | [How a phone decides to ring](https://canvas.aftabalam.tech/phone-ring) | Published |
| 6 | [How a waitlisted train ticket gets confirmed](https://canvas.aftabalam.tech/train-ticket) | Published |
| 7 | [How a lift decides where to stop](https://canvas.aftabalam.tech/lift) | Published |

## Running it

You need Node 22.

```
npm install
npm run dev
```

That serves the site at http://localhost:3000. `npm run dev:lab` does the same and adds the pages under `/lab`, which exist only for development: a placeholder essay, the kit demo, and each figure alone.

`npm run build` writes the finished site to `out/`, and `npm run serve` serves that folder the way the live host does.

## Testing it

| Command | What it checks |
| --- | --- |
| `npm run lint` | ESLint, then the token lint: no colour, font, type size or duration written outside `styles/tokens.css` |
| `npm run typecheck` | TypeScript, strict |
| `npm test` | Unit tests for everything in `lib/`, against published vectors and hand-worked answers |
| `npm run e2e` | End-to-end tests in Chromium, Firefox and WebKit, on desktop and at phone width. Builds the site first |
| `npm run budgets` | JavaScript weight: 90 kB gzipped for the shell, 40 kB for each figure |

The first end-to-end run needs the browsers: `npx playwright install chromium firefox webkit`. To test on another port, set `CANVAS_PORT`.

`npm run share` draws the picture each essay shows when its link is pasted into a chat, into `public/share/`. Run it again, and commit the result, when an essay's title or the resting state of its first figure changes. Nothing else notices a picture that is out of date.

## How it is built

Every page is static HTML, written by Next.js at build time. Nothing runs on a server afterwards.

Next.js would normally add about 137 kB of its own JavaScript to each page. A step after the build, `scripts/islands.mjs`, takes that out. What a page loads is React and a small entry file, 70 kB together. Each figure is drawn into the HTML in its default state, and becomes live as its own React root when you scroll to within a screen of it. With JavaScript off you still get every drawing and caption.

```
app/        pages: contents, one essay, about
content/    one folder per essay: essay.mdx, meta.ts, figures/
kit/        the shared parts every figure is assembled from
lib/        the mechanisms: qr, upi, gps, blood, ring, rail, lift. No React in here
islands/    the browser entry that wakes figures up
strings/    every word of the interface, in one file
styles/     tokens.css holds every colour, size and duration
tests/      unit tests
e2e/        end-to-end tests
docs/       design research, design decisions, facts and sources, handover
```

Figures are assembled from the kit, so that all of them reset, answer the keyboard and shrink to a phone in the same way. [kit/README.md](kit/README.md) says how to build one, around a complete example.

The design is recorded in [docs/DESIGN.md](docs/DESIGN.md) and the references behind it in [docs/design-research.md](docs/design-research.md). Every fact the essays rely on, with the source that settled it, is in [docs/FACTS.md](docs/FACTS.md). [docs/HANDOVER.md](docs/HANDOVER.md) says what is live and what is left to do.

## What it is built with

Versions as chosen on 25 December 2026, after reading the current documentation for each.

| Piece | Version | Documentation read |
| --- | --- | --- |
| Next.js, App Router, static export | 16.5.3 | The docs bundled with the package: static exports, MDX, lazy loading, metadata, the version 16 upgrade guide |
| React and React DOM | 19.3.1 | react.dev reference |
| MDX: `@next/mdx`, `@mdx-js/loader` | 16.5.3, 3.1.1 | Next's MDX guide |
| TypeScript | 6.0.3 | Next's ESLint and TypeScript notes. Version 7 exists, but typescript-eslint does not accept it yet |
| ESLint, `eslint-config-next` | 10.17.0, 16.5.3 | Next's ESLint page |
| Vitest | 5.1.2 | vitest.dev configuration |
| Playwright | 1.66.1 | playwright.dev: web server, CI, Docker |
| Rolldown, for the islands bundle | 1.6.0 | rolldown.rs: getting started, code splitting |
| Literata | 3.103 | The Google Fonts repository and its licence file |
| Barlow | 1.408 | The Google Fonts repository and its licence file |
| GitHub Actions: checkout, setup-node | v7, v7 | Each action's README |
| Vercel, static hosting | | vercel.json, custom 404 pages, cache headers, adding a domain |

The fonts are subsets built by `scripts/make-fonts.py`. Barlow has no rupee sign, so that one character comes from Roboto.

## Licence

The code is MIT licensed, see `LICENSE`. The essay text and the drawings are copyright Aftab Alam and are not covered by that licence. The fonts in `styles/fonts/` are under the SIL Open Font License, and their licence files sit beside them.
