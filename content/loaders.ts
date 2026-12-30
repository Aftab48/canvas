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
  'upi-payment/1': () => import('./upi-payment/figures/1-follow-one-payment'),
  'upi-payment/2': () => import('./upi-payment/figures/2-read-the-shops-code'),
  'upi-payment/3': () => import('./upi-payment/figures/3-look-up-the-address'),
  'upi-payment/4': () => import('./upi-payment/figures/4-carry-the-pin'),
  'upi-payment/5': () => import('./upi-payment/figures/5-break-a-hop'),
  'upi-payment/6': () => import('./upi-payment/figures/6-settle-up'),
  // upi-payment: end

  // phone-location: begin
  'phone-location/1': () => import('./phone-location/figures/1-drag-the-satellites'),
  'phone-location/2': () => import('./phone-location/figures/2-one-distance-one-circle'),
  'phone-location/3': () => import('./phone-location/figures/3-three-circles-one-point'),
  'phone-location/4': () => import('./phone-location/figures/4-turn-time-into-distance'),
  'phone-location/5': () => import('./phone-location/figures/5-fix-the-phones-clock'),
  'phone-location/6': () => import('./phone-location/figures/6-bunch-them-up'),
  'phone-location/7': () => import('./phone-location/figures/7-walk-into-the-city'),
  // phone-location: end

  // blood-donor: begin
  'blood-donor/1': () => import('./blood-donor/figures/1-move-the-hospital'),
  'blood-donor/2': () => import('./blood-donor/figures/2-who-can-give-to-whom'),
  'blood-donor/3': () => import('./blood-donor/figures/3-mix-two-bloods'),
  'blood-donor/4': () => import('./blood-donor/figures/4-count-the-rare-ones'),
  'blood-donor/5': () => import('./blood-donor/figures/5-apply-the-rules'),
  'blood-donor/6': () => import('./blood-donor/figures/6-widen-the-search'),
  'blood-donor/7': () => import('./blood-donor/figures/7-run-the-whole-request'),
  // blood-donor: end

  // phone-ring: begin
  'phone-ring/1': () => import('./phone-ring/figures/1-flip-the-phones-state'),
  'phone-ring/2': () => import('./phone-ring/figures/2-follow-the-ring'),
  'phone-ring/3': () => import('./phone-ring/figures/3-should-it-ring-at-all'),
  'phone-ring/4': () => import('./phone-ring/figures/4-wake-a-sleeping-phone'),
  'phone-ring/5': () => import('./phone-ring/figures/5-beat-the-deadline'),
  'phone-ring/6': () => import('./phone-ring/figures/6-miss-the-call'),
  // phone-ring: end

  // train-ticket: begin
  'train-ticket/1': () => import('./train-ticket/figures/1-cancel-somebody'),
  // train-ticket figure 2: begin
  'train-ticket/2': () => import('./train-ticket/figures/2-share-one-berth'),
  // train-ticket figure 2: end
  // train-ticket figure 3: begin
  'train-ticket/3': () => import('./train-ticket/figures/3-find-one-berth-all-the-way'),
  // train-ticket figure 3: end
  // train-ticket figure 4: begin
  'train-ticket/4': () => import('./train-ticket/figures/4-two-to-a-berth'),
  // train-ticket figure 4: end
  // train-ticket figure 5: begin
  'train-ticket/5': () => import('./train-ticket/figures/5-two-number-ones'),
  // train-ticket figure 5: end
  // train-ticket figure 6: begin
  'train-ticket/6': () => import('./train-ticket/figures/6-make-the-chart'),
  // train-ticket figure 6: end
  // train-ticket figure 7: begin
  'train-ticket/7': () => import('./train-ticket/figures/7-fill-the-train'),
  // train-ticket figure 7: end
  // train-ticket: end

  // lift: begin
  'lift/1': () => import('./lift/figures/1-press-the-button'),
  // lift figure 2: begin
  'lift/2': () => import('./lift/figures/2-three-rules-three-callers'),
  // lift figure 2: end
  // lift figure 3: begin
  'lift/3': () => import('./lift/figures/3-wait-on-the-eighth-floor'),
  // lift figure 3: end
  // lift figure 4: begin
  'lift/4': () => import('./lift/figures/4-count-what-a-stop-costs'),
  // lift figure 4: end
  // lift figure 5: begin
  'lift/5': () => import('./lift/figures/5-which-lift-should-answer'),
  // lift figure 5: end
  // lift figure 6: begin
  'lift/6': () => import('./lift/figures/6-say-your-floor-first'),
  // lift figure 6: end
  // lift figure 7: begin
  'lift/7': () => import('./lift/figures/7-run-the-building'),
  // lift figure 7: end
  // lift: end
}
