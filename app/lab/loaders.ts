import type { Figures } from '@/kit/FigureSlot'

// Kept apart from content/loaders.ts so that no lab code can reach the live site.
export const labFigures: Figures = {
  'placeholder/1': () => import('./placeholder/figures/1-slide-the-dot'),
  'placeholder/2': () => import('./placeholder/figures/2-cross-the-field'),
  'placeholder/3': () => import('./placeholder/figures/3-every-control'),
}
