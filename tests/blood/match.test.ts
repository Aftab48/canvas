import { describe, expect, it } from 'vitest'
import * as blood from '@/lib/blood'
import { RULES, type BloodGroup, type BloodRequest, type Donor, type ScoreContext, type Urgency } from '@/lib/blood'
import { daysAgo, donor, NO_RESULTS, NOW } from './helpers'

const CITY = blood.MAP.places[0]!
const TIME = { now: NOW, hour: 10 }
const request = (change: Partial<BloodRequest> = {}): BloodRequest => ({
  group: 'O-',
  hospital: { x: 42, y: 56 },
  radiusKm: 35,
  units: 2,
  urgency: 'critical',
  ...change,
})

describe('calculateDistance', () => {
  // Results of the real calculateDistance at commit 8a29de3.
  it.each([
    [22.5726, 88.3639, 22.6726, 88.3639, 11.1],
    [22.5726, 88.3639, 22.5726, 88.4639, 10.3],
    [28.6139, 77.209, 19.076, 72.8777, 1148.1],
    [12, 34, 12, 34, 0],
    [0, 0, 0, 1, 111.2],
  ])('from %f, %f to %f, %f is %f km', (lat1, lng1, lat2, lng2, expected) => {
    expect(blood.calculateDistance(lat1, lng1, lat2, lng2)).toBe(expected)
  })
})

describe('distanceKm', () => {
  it('agrees with a ruler laid on the map, even from corner to corner', () => {
    const corners = [0, 140].flatMap((x) => [0, 100].map((y) => ({ x, y })))
    for (const from of [...corners, ...blood.MAP.places])
      for (const to of [...corners, ...blood.MAP.places])
        expect(Math.abs(blood.distanceKm(from, to) - Math.hypot(from.x - to.x, from.y - to.y))).toBeLessThan(0.06)
  })

  it('puts the towns beyond the first, second and third circle from the city', () => {
    expect(blood.MAP.places.map((place) => blood.distanceKm(CITY, place))).toEqual([0, 29.7, 55, 89.2])
  })
})

describe('score', () => {
  const x = donor({ lastDonation: daysAgo(160), haemoglobin: 14.5, bmi: 22, recentVaccination: false })
  const y = donor({ sex: 'FEMALE', haemoglobin: null, bmi: null, recentVaccination: null })
  const context = (distanceKm: number, radiusKm: number, urgency: Urgency, hour: number, unscreened = false) =>
    ({ now: NOW, hour, distanceKm, radiusKm, urgency, unscreened }) satisfies ScoreContext
  const alerted = (alerts: number, accepted: number, averageReplyMinutes: number) => ({
    ...x,
    history: { alerts, accepted, averageReplyMinutes },
  })

  // Results of the real scoreDonor at commit 8a29de3: distance, history, responsiveness, time of day, health, final.
  it.each([
    ['X near by', alerted(4, 2, 5), context(3, 35, 'critical', 10), [91.4, 100, 64.5, 100, 100, 88.6]],
    ['X unscreened', alerted(4, 2, 5), context(3, 35, 'critical', 10, true), [91.4, 100, 64.5, 100, 100, 66.4]],
    ['Y at night', y, context(20, 35, 'high', 22, true), [42.9, 80, 50, 40, 67, 42]],
    ['Y in a wider circle', y, context(20, 70, 'high', 22, true), [71.4, 80, 50, 40, 67, 48.5]],
    ['X on the edge, slow to reply', alerted(10, 1, 400), context(35, 35, 'medium', 18), [0, 100, 7, 80, 100, 44.8]],
  ])('%s', (_, who, given, expected) => {
    expect(Object.values(blood.score(who, given))).toEqual(expected)
  })

  const at = (change: Partial<Donor>, given = context(0, 35, 'medium', 3)) => blood.score(donor(change), given)

  it.each([
    [89.9, 0],
    [90, 100],
    [180, 100],
    [180.1, 80],
    [365, 80],
    [365.1, 60],
    [730, 60],
    [730.1, 40],
  ])('scores a man %f days after giving at %i for history', (days, expected) => {
    expect(at({ lastDonation: daysAgo(days) }).history).toBe(expected)
    // A woman's bands sit 30 days later.
    expect(at({ sex: 'FEMALE', lastDonation: daysAgo(days + 30) }).history).toBe(expected)
  })

  it('scores each hour of the day, except for a critical request', () => {
    const hours = Array.from({ length: 24 }, (_, hour) => hour)
    const row = (urgency: Urgency) => hours.map((hour) => at({}, context(0, 35, urgency, hour)).timeOfDay)
    const night = Array<number>(9).fill(40)
    expect(row('high')).toEqual([...night, 100, 100, 80, 80, 80, 100, 100, 100, 80, 80, 80, 40, 40, 40, 40])
    expect(new Set(row('critical'))).toEqual(new Set([100]))
  })

  it('adds up the health parts, with the gaps between bands that production has', () => {
    expect(at({}).health).toBe(92) // 14 is not above 13 + 1, so 32 and not 40
    expect(at({ haemoglobin: 14.1 }).health).toBe(100)
    expect(at({ haemoglobin: 14.1, bmi: 24.95 }).health).toBe(88)
    expect(at({ haemoglobin: 14.1, bmi: 27 }).health).toBe(94)
    expect(at({ haemoglobin: 14.1, onMedicine: true }).health).toBe(97)
    expect(at({ haemoglobin: 14.1, recentVaccination: true }).health).toBe(95)
  })

  it.each([
    [18.4, 18],
    [18.5, 30],
    [24.9, 30],
    [25, 24],
    [29.9, 24],
    [30, 18],
    [null, 18],
  ])('gives a body mass index of %d %i points', (bmi, points) => {
    // 40 for haemoglobin, 15 for no recent vaccination and 15 for no medicine make up the rest.
    expect(at({ haemoglobin: 14.1, bmi }).health).toBe(70 + points)
  })

  it('never lets distance count against a donor outside the circle', () => {
    expect(at({}, context(80, 35, 'high', 10)).distance).toBe(0)
  })

  it('takes a missing or zero reply time as ten minutes', () => {
    const history = { alerts: 2, accepted: 1 }
    for (const averageReplyMinutes of [null, 0, 10])
      expect(at({ history: { ...history, averageReplyMinutes } }).responsiveness).toBe(64)
  })
})

describe('match', () => {
  it('applies the filters in production order and says which one stopped each donor', () => {
    const donors = [
      donor({ id: 1 }),
      donor({ id: 2, group: 'O+', weightKg: 40, x: 130 }), // fails everything: the group is what counts
      donor({ id: 3, weightKg: 40, lastDonation: daysAgo(3), x: 130 }), // ineligible comes before too far
      donor({ id: 4, x: 130 }),
    ]
    const result = blood.match(request(), donors, TIME)
    expect(result.outcomes.map(({ stage, failed }) => [stage, failed])).toEqual([
      ['matched', []],
      ['incompatible', []],
      ['ineligible', ['weight', 'gap']],
      ['too-far', []],
    ])
    expect(result.outcomes.map((one) => one.donor)).toEqual(donors)
    expect(result.outcomes[3]!.distanceKm).toBe(88)
    expect(result.counts).toEqual({ donors: 4, compatible: 3, eligible: 2, inRadius: 1 })
    expect(result.nearestKm).toBe(0)
    expect(result.problem).toBeNull()
  })

  it('counts a donor on the radius as inside, after rounding', () => {
    const donors = [35, 35.04, 35.06].map((x, i) => donor({ id: i, x }))
    const { outcomes } = blood.match(request({ hospital: { x: 0, y: 56 } }), donors, TIME)
    expect(outcomes.map((one) => [one.distanceKm, one.stage])).toEqual([
      [35, 'matched'],
      [35, 'matched'],
      [35.1, 'too-far'],
    ])
  })

  it('ranks by the production score', () => {
    const history = { alerts: 4, accepted: 2, averageReplyMinutes: 5 }
    const near = donor({ id: 9, x: 45, lastDonation: daysAgo(160), haemoglobin: 14.5, history })
    const nearButUnknown = { ...near, id: 1, haemoglobin: null, tests: NO_RESULTS }
    const far = donor({ id: 2, x: 77 })
    const { matched } = blood.match(request(), [nearButUnknown, far, near], TIME)
    expect(matched.map((one) => [one.rank, one.donor.id, one.unscreened])).toEqual([
      [1, 9, false],
      [2, 1, true],
      [3, 2, false],
    ])
    expect(matched[0]!.scores.final).toBe(88.6)
  })

  it('gives the nearest donor, who need not be the best ranked', () => {
    const nearButUnknown = donor({ id: 1, x: 43, haemoglobin: null, tests: NO_RESULTS })
    const { matched, nearestKm } = blood.match(request(), [nearButUnknown, donor({ id: 2, x: 45 })], TIME)
    expect(matched[0]!.donor.id).toBe(2)
    expect(nearestKm).toBe(1)
  })

  it('breaks ties by donor id, whatever order the donors come in', () => {
    const donors = [5, 3, 8, 1].map((id) => donor({ id }))
    expect(blood.match(request(), donors, TIME).matched.map((one) => one.donor.id)).toEqual([1, 3, 5, 8])
  })

  it('passes on the rules in force', () => {
    const donors = [donor({ weightKg: 40 })]
    expect(blood.match(request(), donors, TIME).matched).toHaveLength(0)
    const rules = RULES.filter((rule) => rule !== 'weight')
    expect(blood.match(request(), donors, { ...TIME, rules }).matched).toHaveLength(1)
  })

  it.each([
    ['group', { group: 'X' as BloodGroup }],
    ['hospital', { hospital: { x: NaN, y: 0 } }],
    ['hospital', { hospital: { x: 0, y: Infinity } }],
    ['radius', { radiusKm: 0 }],
    ['radius', { radiusKm: -5 }],
    ['radius', { radiusKm: NaN }],
    ['radius', { radiusKm: Infinity }],
    ['units', { units: 0 }],
    ['units', { units: NaN }],
    ['units', { units: 5.5 }], // would make a batch of 11, which no circle could fill to exactly
  ] as const)('reports a bad %s instead of throwing', (problem, change) => {
    const bad = request(change)
    expect(blood.match(bad, [donor()], TIME)).toMatchObject({ problem, matched: [], outcomes: [], nearestKm: null })
    expect(blood.escalate(bad, [donor()], TIME)).toMatchObject({ problem, steps: [], batchFilledAt: null })
    const run = blood.simulate(bad, [donor()], { ...TIME, seed: 1, assumedResponseRate: 0.5 })
    expect(run).toMatchObject({ problem, steps: [], confirmed: null })
  })

  it('accepts a hospital off the map and an empty list of donors', () => {
    const away = blood.match(request({ hospital: { x: -900, y: 4000 } }), [donor()], TIME)
    expect(away).toMatchObject({ problem: null, matched: [], nearestKm: null })
    expect(blood.match(request(), [], TIME).counts).toEqual({ donors: 0, compatible: 0, eligible: 0, inRadius: 0 })
  })
})

describe('starting radius', () => {
  it('holds the production values', () => {
    expect(blood.RADIUS_BY_URGENCY).toEqual({ critical: 20, high: 35, medium: 50, low: 75 })
    expect(blood.FORM_RADIUS_KM).toBe(10)
  })
})
