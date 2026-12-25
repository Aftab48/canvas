'use client'

import { lazyFigure } from '@/kit/LazyFigure'

// One line per figure: '<slug>/<n>': () => import('./<slug>/figures/<n>-<kebab-title>').
// The path must be written out in full, because the bundler reads it at build time.
export const EssayFigure = lazyFigure({})
