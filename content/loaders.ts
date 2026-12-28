import type { Figures } from '@/kit/FigureSlot'

// The one list of figures. The pages read it to draw each figure into the HTML, and islands/entry.ts reads it to
// fetch the same figure in the browser. One line per figure:
//   '<slug>/<n>': () => import('./<slug>/figures/<n>-<kebab-title>'),
// The path must be written out in full, because the bundlers read it at build time.
// An essay's lines go between its two comments and nowhere else, so that essays written at the same time never touch
// the same lines.
export const figures: Figures = {
  // qr-code: begin
  'qr-code/0': () => import('./qr-code/figures/0-opening'),
  'qr-code/1': () => import('./qr-code/figures/1-scratch-the-code'),
  'qr-code/2': () => import('./qr-code/figures/2-find-the-parts'),
  'qr-code/3': () => import('./qr-code/figures/3-spell-it-in-squares'),
  'qr-code/4': () => import('./qr-code/figures/4-corrupt-a-byte'),
  'qr-code/5': () => import('./qr-code/figures/5-spread-the-damage'),
  'qr-code/6': () => import('./qr-code/figures/6-pick-a-mask'),
  'qr-code/7': () => import('./qr-code/figures/7-cover-it-with-a-logo'),
  // qr-code: end

  // upi-payment: begin
  // upi-payment: end

  // phone-location: begin
  // phone-location: end

  // blood-donor: begin
  'blood-donor/1': () => import('./blood-donor/figures/1-move-the-hospital'),
  // blood-donor figure 2: begin
  'blood-donor/2': () => import('./blood-donor/figures/2-who-can-give-to-whom'),
  // blood-donor figure 2: end
  // blood-donor figure 3: begin
  'blood-donor/3': () => import('./blood-donor/figures/3-mix-two-bloods'),
  // blood-donor figure 3: end
  // blood-donor figure 4: begin
  'blood-donor/4': () => import('./blood-donor/figures/4-count-the-rare-ones'),
  // blood-donor figure 4: end
  // blood-donor figure 5: begin
  'blood-donor/5': () => import('./blood-donor/figures/5-apply-the-rules'),
  // blood-donor figure 5: end
  // blood-donor figure 6: begin
  'blood-donor/6': () => import('./blood-donor/figures/6-widen-the-search'),
  // blood-donor figure 6: end
  // blood-donor figure 7: begin
  'blood-donor/7': () => import('./blood-donor/figures/7-run-the-whole-request'),
  // blood-donor figure 7: end
  // blood-donor: end

  // phone-ring: begin
  // phone-ring: end
}
