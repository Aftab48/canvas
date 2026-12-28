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
  'phone-location/1': () => import('./phone-location/figures/1-drag-the-satellites'),
  // phone-location figure 2: begin
  'phone-location/2': () => import('./phone-location/figures/2-one-distance-one-circle'),
  // phone-location figure 2: end
  // phone-location figure 3: begin
  'phone-location/3': () => import('./phone-location/figures/3-three-circles-one-point'),
  // phone-location figure 3: end
  // phone-location figure 4: begin
  'phone-location/4': () => import('./phone-location/figures/4-turn-time-into-distance'),
  // phone-location figure 4: end
  // phone-location figure 5: begin
  'phone-location/5': () => import('./phone-location/figures/5-fix-the-phones-clock'),
  // phone-location figure 5: end
  // phone-location figure 6: begin
  'phone-location/6': () => import('./phone-location/figures/6-bunch-them-up'),
  // phone-location figure 6: end
  // phone-location figure 7: begin
  'phone-location/7': () => import('./phone-location/figures/7-walk-into-the-city'),
  // phone-location figure 7: end
  // phone-location: end

  // blood-donor: begin
  // blood-donor: end

  // phone-ring: begin
  // phone-ring: end
}
