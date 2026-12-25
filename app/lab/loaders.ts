'use client'

import { lazyFigure } from '@/kit/LazyFigure'

// Kept apart from content/loaders.ts so that no lab code can reach the live site.
export const LabFigure = lazyFigure({
  'placeholder/1': () => import('./placeholder/figures/1-slide-the-dot'),
  'placeholder/2': () => import('./placeholder/figures/2-cross-the-field'),
})
