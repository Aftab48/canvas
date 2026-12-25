import type { Figures } from '@/kit/FigureSlot'

// Kept apart from content/loaders.ts so that no lab code can reach the live site.
export const labFigures: Figures = {
  'placeholder/1': () => import('./placeholder/figures/1-slide-the-dot'),
  'placeholder/2': () => import('./placeholder/figures/2-cross-the-field'),
  'placeholder/3': () => import('./placeholder/figures/3-every-control'),
  'kit/1': () => import('./kit/figures/1-move-the-pin'),
  'kit/2': () => import('./kit/figures/2-change-a-lamp'),
  'kit/3': () => import('./kit/figures/3-rub-out-the-stamp'),
  'kit/4': () => import('./kit/figures/4-post-a-letter'),
  'kit/5': () => import('./kit/figures/5-set-every-control'),
  'kit/6': () => import('./kit/figures/6-read-the-marks'),
  'kit/7': () => import('./kit/figures/7-a-bare-figure'),
  'kit/8': () => import('./kit/figures/8-fill-the-jar'),
  'kit/9': () => import('./kit/figures/9-send-the-bus-round'),
  'kit/10': () => import('./kit/figures/10-level-the-glasses'),
}
