import { expect, it } from 'vitest'
import { CITY, layersOf, onSheet, SHEETS, SIZES } from '@/content/blood-donor/figures/map'
import { CLOCK, makeDonors, match, RADIUS_BY_URGENCY } from '@/lib/blood'

it('lays 142 discs over each other as if they were drawn one by one, in far fewer paths', () => {
  const request = { group: 'AB+', hospital: CITY, radiusKm: RADIUS_BY_URGENCY.high, units: 2, urgency: 'high' } as const
  for (const name of ['narrow', 'wide'] as const) {
    const discs = match(request, makeDonors(), CLOCK).matched.map(({ donor }) => onSheet(SHEETS[name], donor))
    const layers = layersOf(discs, SIZES[name].disc)
    expect(layers.flat()).toHaveLength(142)
    expect(layers.length).toBeLessThan(30)
    const layerOf = (disc: (typeof discs)[number]) => layers.findIndex((layer) => layer.includes(disc))
    for (const [i, upper] of discs.entries())
      for (const lower of discs.slice(0, i))
        if (Math.hypot(upper.x - lower.x, upper.y - lower.y) < 2 * SIZES[name].disc) expect(layerOf(upper)).toBeGreaterThan(layerOf(lower))
  }
})
