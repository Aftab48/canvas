/**
 * The numbers essay 4 prints, worked out by the library from the exact inputs its figures use. A caption, a readout, a
 * description, an end-to-end test or a sentence may state a number only if it is pinned here. If one of these fails,
 * the words that quote it are wrong too.
 *
 * Every number about donors holds on this invented map only. None of them is a finding about real people or cities.
 */
import { describe, expect, it } from 'vitest'
import * as blood from '@/lib/blood'
import { BLOOD_GROUPS, RULES, type BloodGroup, type Donor, type Point, type Rule } from '@/lib/blood'

const DONORS = blood.makeDonors()
const [CITY, NEAR_TOWN, MIDDLE_TOWN, FAR_TOWN] = blood.MAP.places as [blood.Place, blood.Place, blood.Place, blood.Place]
const NEGATIVE = ['O-', 'A-', 'B-', 'AB-'] as const
const POSITIVE = ['O+', 'A+', 'B+', 'AB+'] as const

/** One value per group, in BLOOD_GROUPS order. */
const perGroup = <T>(value: (group: BloodGroup) => T) => BLOOD_GROUPS.map(value)

/** Figure 1's request. */
const matchAt = (group: BloodGroup, hospital: Point, radiusKm = blood.RADIUS_BY_URGENCY.high) =>
  blood.match({ group, hospital, radiusKm, units: 2, urgency: 'high' }, DONORS, blood.CLOCK)

/** The request of figures 6 and 7. */
const critical = (group: BloodGroup, hospital: Point = CITY) =>
  ({ group, hospital, radiusKm: blood.FORM_RADIUS_KM, units: 2, urgency: 'critical' }) as const

const nearestPlace = (point: Point) =>
  blood.MAP.places.map((place) => ({ id: place.id, km: blood.distanceKm(place, point) })).sort((a, b) => a.km - b.km)[0]!

/** Everyone who suits the patient's group and passes the six rules, wherever they live. */
const askable = (group: BloodGroup) => matchAt(group, CITY, 1000).matched.map(({ donor }) => donor)

/** Everywhere the pin of figures 1 and 7 can stand. It moves in steps of 0.1 km. */
function* pinPlaces(stepsPerKm: number): Generator<Point> {
  const { x, y } = blood.HOSPITAL_RANGE
  for (let i = x[0] * stepsPerKm; i <= x[1] * stepsPerKm; i++)
    for (let j = y[0] * stepsPerKm; j <= y[1] * stepsPerKm; j++) yield { x: i / stepsPerKm, y: j / stepsPerKm }
}

describe('the map that figures 1, 6 and 7 share', () => {
  it('is 140 by 100 km, with 300 donors, a city and three towns about 30, 55 and 89 km from it', () => {
    expect([blood.MAP.widthKm, blood.MAP.heightKm, DONORS.length, blood.MAP.places.length]).toEqual([140, 100, 300, 4])
    expect(CITY).toMatchObject({ x: 42, y: 56 })
    expect([NEAR_TOWN, MIDDLE_TOWN, FAR_TOWN].map((town) => blood.distanceKm(CITY, town))).toEqual([29.7, 55, 89.2])
  })

  it('has 121 donors within 10 km of the city, 6 above the pin and none below it', () => {
    expect(DONORS.filter((donor) => blood.distanceKm(CITY, donor) <= 10)).toHaveLength(121)
    expect(DONORS.filter((donor) => donor.y < blood.HOSPITAL_RANGE.y[0])).toHaveLength(6)
    expect(DONORS.filter((donor) => donor.y > blood.HOSPITAL_RANGE.y[1])).toHaveLength(0)
  })
})

describe('figure 1, Move the hospital', () => {
  const start = matchAt('O-', CITY)

  it('starts with 300, 6, 5 and 3 people, the nearest 6.6 km away', () => {
    expect(start.counts).toEqual({ donors: 300, compatible: 6, eligible: 5, inRadius: 3 })
    expect(start.nearestKm).toBe(6.6)
  })

  it('draws 294 dots, 3 dashed rings (1 ruled out, 2 too far) and 3 discs at the start', () => {
    const count = (stage: blood.Stage) => start.outcomes.filter((one) => one.stage === stage).length
    expect([count('incompatible'), count('ineligible'), count('too-far'), count('matched')]).toEqual([294, 1, 2, 3])
  })

  it('finds one of the three 6.6 km from the city and two in the near town', () => {
    const found = start.matched.map(({ donor, distanceKm }) => [distanceKm, nearestPlace(donor)] as const)
    expect(found.sort((a, b) => a[0] - b[0])).toEqual([
      [6.6, { id: 'city', km: 6.6 }],
      [28.2, { id: 'town-1', km: 1.7 }],
      [30.5, { id: 'town-1', km: 1.2 }],
    ])
    // Exactly one donor stands at the nearest distance, so looking the donor up by it is safe here.
    expect(start.matched.filter((one) => one.distanceKm === start.nearestKm)).toHaveLength(1)
  })

  it('fits the three matched donors into the crop of the contents still', () => {
    for (const { donor } of start.matched) {
      expect(donor.x > 2 && donor.x < 102).toBe(true)
      expect(donor.y > 22 && donor.y < 82).toBe(true)
    }
  })

  it.each([
    ['O-', 6, 5, [3, 3, 1, 1]],
    ['O+', 111, 64, [51, 42, 6, 6]],
    ['A-', 10, 8, [4, 3, 3, 1]],
    ['A+', 180, 104, [78, 64, 13, 12]],
    ['B-', 11, 9, [6, 6, 1, 2]],
    ['B+', 208, 135, [102, 84, 12, 16]],
    ['AB-', 16, 13, [8, 6, 3, 2]],
    ['AB+', 300, 191, [142, 115, 21, 23]],
  ] as const)('%s: %i have the right group, %i of those pass, and by place %j are within 35 km', (group, right, pass, near) => {
    expect(matchAt(group, CITY).counts).toMatchObject({ compatible: right, eligible: pass })
    expect(blood.MAP.places.map((place) => matchAt(group, place).counts.inRadius)).toEqual(near)
  })

  it.each([
    ['O-', [6.6, 1.2, 1.7, 2.9]],
    ['O+', [0.4, 1.2, 1.2, 1.7]],
    ['A-', [6.6, 1.2, 0.4, 2.9]],
    ['A+', [0.4, 1.2, 0.4, 0.9]],
    ['B-', [6.6, 1.2, 1.7, 2.9]],
    ['B+', [0.4, 1.2, 0.2, 1.7]],
    ['AB-', [6.6, 1.2, 0.4, 2.9]],
    ['AB+', [0.4, 1.2, 0.2, 0.9]],
  ] as const)('%s: by place, the nearest person who can be asked is %j km away', (group, km) => {
    expect(blood.MAP.places.map((place) => matchAt(group, place).nearestKm)).toEqual(km)
  })

  it('goes from 3 to 1 on the trip to the far town, and to 6 when the sign changes', () => {
    // The keyboard path: Shift+Right 8 times, Right 4 times, Shift+Up 3 times.
    const end = { x: CITY.x + 8 * 10 + 4, y: CITY.y - 3 * 10 }
    expect(end).toEqual({ x: FAR_TOWN.x, y: FAR_TOWN.y })
    expect([matchAt('O-', end).counts.inRadius, matchAt('O+', end).counts.inRadius]).toEqual([1, 6])
    expect([matchAt('O-', end).nearestKm, matchAt('O+', end).nearestKm]).toEqual([2.9, 1.7])
    // A drag that lands up to 2 km off reads the same for O negative, and is still "In the far town".
    for (let dx = -20; dx <= 20; dx++)
      for (let dy = -20; dy <= 20; dy++) {
        const near = { x: end.x + dx / 10, y: end.y + dy / 10 }
        expect(matchAt('O-', near).counts.inRadius).toBe(1)
        expect(blood.whereabouts(near)).toEqual({ place: 'town-3', km: null })
      }
  })

  it('finds nobody for O negative in the top left corner of the range, 52 km from the city', () => {
    const { x, y } = blood.HOSPITAL_RANGE
    const corner = { x: x[0], y: y[0] }
    expect(matchAt('O-', corner)).toMatchObject({ counts: { eligible: 5, inRadius: 0 }, nearestKm: null })
    expect(blood.whereabouts(corner)).toEqual({ place: 'city', km: 52 })
  })

  it('says where the pin is: in a place, or whole kilometres from the nearest one and never fewer than 6', () => {
    expect(blood.MAP.places.map(blood.whereabouts)).toEqual(blood.MAP.places.map(({ id }) => ({ place: id, km: null })))
    // The city reaches 14 km from its middle and a town 6, both ends included.
    expect([14, 15].map((east) => blood.whereabouts({ x: CITY.x + east, y: CITY.y }).km)).toEqual([null, 15])
    expect([6, 7].map((south) => blood.whereabouts({ x: FAR_TOWN.x, y: FAR_TOWN.y + south }).km)).toEqual([null, 7])
    expect(blood.whereabouts({ x: MIDDLE_TOWN.x, y: MIDDLE_TOWN.y + 12 })).toEqual({ place: 'town-2', km: 12 })
    for (const place of pinPlaces(1)) expect(blood.whereabouts(place).km ?? 6).toBeGreaterThanOrEqual(6)
  })

  it('picks a caption that is true in every state that shows it', () => {
    for (const group of BLOOD_GROUPS)
      for (const place of pinPlaces(0.2)) {
        const { counts, nearestKm, outcomes } = matchAt(group, place)
        const caption = blood.matchCaption(counts)
        expect(caption === 'nobody').toBe(nearestKm === null)
        // "All 5 people who have the right group for O negative and pass the rules live more than 35 km from the hospital."
        if (caption === 'nobody') expect(outcomes.filter((one) => one.stage === 'too-far')).toHaveLength(counts.eligible)
        // "All 300 invented donors have a group that suits AB positive."
        else expect(caption).toBe(group === 'AB+' ? 'everybody-suits' : 'some-suit')
        // More than one person passes in every state, so only the last count of a caption can be 1.
        expect(counts.eligible).toBeGreaterThan(1)
      }
  })

  it('finds from 0 to 4 people for O negative at every place the pin can stand, never 5, and 0 at 15% of them', () => {
    // The whole space: 1,010,061 places, 0.1 km apart.
    const suitable = askable('O-')
    const places = [0, 0, 0, 0, 0, 0]
    for (const place of pinPlaces(10)) {
      let found = 0
      for (const donor of suitable) if (blood.distanceKm(place, donor) <= 35) found++
      places[found]!++
    }
    expect(places).toEqual([152_018, 485_565, 152_519, 178_376, 41_583, 0])
    expect((152_018 / 1_010_061).toFixed(2)).toBe('0.15')
  })

  it('can find nobody for every group, and at most these many people', () => {
    // Every whole kilometre the pin can stand on. A run over all 0.1 km places gave the same eight maxima.
    const range = perGroup((group) => {
      const suitable = askable(group)
      let [least, most] = [Infinity, 0]
      for (const place of pinPlaces(1)) {
        let found = 0
        for (const donor of suitable) if (blood.distanceKm(place, donor) <= 35) found++
        least = Math.min(least, found)
        most = Math.max(most, found)
      }
      return [least, most]
    })
    expect(range).toEqual([[0, 4], [0, 54], [0, 7], [0, 87], [0, 7], [0, 110], [0, 11], [0, 154]])
  })

  it('never has everybody who passes inside the circle, for any group or place', () => {
    // Two O negative donors live more than two radii apart, and O negative cells suit every patient.
    const by = (id: blood.Place['id']) => askable('O-').find((donor) => nearestPlace(donor).id === id)!
    const [one, other] = [by('city'), by('town-3')]
    expect(blood.distanceKm(one, other)).toBeGreaterThan(2 * 35.1)
    for (const group of BLOOD_GROUPS) expect(askable(group)).toEqual(expect.arrayContaining([one, other]))
  })

  it('takes 35 km from what production uses for high urgency with no distance set', () => {
    expect(blood.RADIUS_BY_URGENCY).toEqual({ critical: 20, high: 35, medium: 50, low: 75 })
  })
})

describe('figure 2, Who can give to whom', () => {
  const givesTo = (donor: BloodGroup, component: blood.Component) =>
    BLOOD_GROUPS.filter((patient) => blood.compatible(donor, patient, component)).length
  const ticks = (component: blood.Component) => perGroup((group) => givesTo(group, component)).reduce((a, b) => a + b)

  it('has 27 ticks and 37 empty cells for red cells, 36 ticks for plasma', () => {
    expect([ticks('red-cells'), 64 - ticks('red-cells'), ticks('plasma')]).toEqual([27, 37, 36])
  })

  it('gives these verdicts, by patient', () => {
    expect(perGroup((group) => blood.donorsFor(group).length)).toEqual([1, 2, 2, 4, 2, 4, 4, 8])
    expect(perGroup((group) => blood.donorsFor(group, 'plasma').length)).toEqual([8, 8, 4, 4, 4, 4, 2, 2])
  })

  it('lists the donors each red-cell caption names', () => {
    expect(perGroup((group) => blood.donorsFor(group).join(' '))).toEqual([
      ...['O-', 'O- O+', 'O- A-', 'O- O+ A- A+', 'O- B-', 'O- O+ B- B+', 'O- A- B- AB-'],
      'O- O+ A- A+ B- B+ AB- AB+',
    ])
  })

  it('has one full row and one full column for red cells, two of each for plasma', () => {
    const full = (count: (group: BloodGroup) => number) => BLOOD_GROUPS.filter((group) => count(group) === 8)
    expect(full((group) => givesTo(group, 'red-cells'))).toEqual(['O-'])
    expect(full((group) => blood.donorsFor(group).length)).toEqual(['AB+'])
    expect(full((group) => givesTo(group, 'plasma'))).toEqual(['AB-', 'AB+'])
    expect(full((group) => blood.donorsFor(group, 'plasma').length)).toEqual(['O-', 'O+'])
  })

  it('ignores the sign for plasma, so the grid falls into two-by-two blocks', () => {
    const flip = (group: BloodGroup) => (group.endsWith('+') ? group.replace('+', '-') : group.replace('-', '+')) as BloodGroup
    for (const donor of BLOOD_GROUPS)
      for (const patient of BLOOD_GROUPS) {
        const suits = blood.compatible(donor, patient, 'plasma')
        expect(blood.compatible(flip(donor), patient, 'plasma')).toBe(suits)
        expect(blood.compatible(donor, flip(patient), 'plasma')).toBe(suits)
      }
    // An A patient takes A and AB plasma, a B patient B and AB, an AB patient AB only.
    expect(blood.donorsFor('A-', 'plasma')).toEqual(['A-', 'A+', 'AB-', 'AB+'])
    expect(blood.donorsFor('B-', 'plasma')).toEqual(['B-', 'B+', 'AB-', 'AB+'])
    expect(blood.donorsFor('AB-', 'plasma')).toEqual(['AB-', 'AB+'])
  })

  it('takes seven presses of the right arrow from O negative to AB positive', () => {
    expect(BLOOD_GROUPS.indexOf('AB+') - BLOOD_GROUPS.indexOf('O-')).toBe(7)
  })
})

describe('figure 3, Mix two bloods', () => {
  const reactions = BLOOD_GROUPS.flatMap((donor) => BLOOD_GROUPS.map((patient) => blood.reaction(donor, patient)))

  it('starts with A positive cells in O positive plasma: anti-A locks on, anti-B floats free, D plays no part', () => {
    expect(blood.reaction('A+', 'O+')).toEqual({
      outcome: 'attacked',
      donorMarkers: ['A', 'D'],
      patientMarkers: ['D'],
      patientAntibodies: ['A', 'B'],
      attacked: ['A'],
      dIsNew: false,
    })
  })

  it('goes from an attack to clear to no attack yet, on the test route', () => {
    const route = [['A+', 'O+'], ['O+', 'O+'], ['O+', 'O-']] as const
    expect(route.map(([donor, patient]) => blood.reaction(donor, patient).outcome)).toEqual(['attacked', 'clear', 'sensitises'])
    // The pair the live region's example names.
    expect(blood.reaction('B+', 'O+').outcome).toBe('attacked')
  })

  it('covers all 64 pairs: 27 clear, 9 sensitise, 28 attacked, split over the captions like this', () => {
    const count = (test: (one: blood.Reaction) => boolean) => reactions.filter(test).length
    expect((['clear', 'sensitises', 'attacked'] as const).map((outcome) => count((one) => one.outcome === outcome))).toEqual([27, 9, 28])
    const captions = {
      attacked: 21,
      'attacked-and-d': 7,
      'd-is-new': 9,
      'no-antibodies': 12,
      'no-markers': 6,
      'same-markers': 9,
    } satisfies Record<blood.MixtureCaption, number>
    for (const [caption, pairs] of Object.entries(captions))
      expect(count((one) => blood.mixtureCaption(one) === caption), caption).toBe(pairs)
    // Both letters are attacked in 4 of the 28, AB cells in the plasma of an O patient, so a caption names one marker or two.
    expect(count((one) => one.attacked.length === 2)).toBe(4)
  })

  it('picks a caption that is true in every state that shows it', () => {
    for (const one of reactions) {
      const { attacked, donorMarkers, patientMarkers, patientAntibodies, dIsNew } = one
      switch (blood.mixtureCaption(one)) {
        case 'attacked':
        case 'attacked-and-d':
          // "The donor's cells carry A, which the patient's own cells lack, so antibodies already in the plasma lock on to it."
          expect(attacked.length).toBeGreaterThan(0)
          for (const marker of attacked) {
            expect(donorMarkers).toContain(marker)
            expect(patientMarkers).not.toContain(marker)
            expect(patientAntibodies).toContain(marker)
          }
          // "... and D, which is also new to this patient."
          expect(dIsNew).toBe(blood.mixtureCaption(one) === 'attacked-and-d')
          break
        case 'd-is-new':
          expect([attacked, donorMarkers.includes('D'), patientMarkers.includes('D')]).toEqual([[], true, false])
          break
        case 'no-antibodies':
          // "The patient's own cells carry both A and B, so their plasma has no antibodies to either."
          expect(patientMarkers).toEqual(expect.arrayContaining(['A', 'B']))
          expect([patientAntibodies, attacked, dIsNew]).toEqual([[], [], false])
          break
        case 'no-markers':
          // "None of the antibodies here lock on to them": there are some.
          expect(patientAntibodies.length).toBeGreaterThan(0)
          expect([donorMarkers, attacked]).toEqual([[], []])
          break
        case 'same-markers':
          // "The patient's own cells carry every A, B or D marker that the donor's cells do."
          expect(patientAntibodies.length).toBeGreaterThan(0)
          expect(donorMarkers.length).toBeGreaterThan(0)
          expect(donorMarkers.every((marker) => patientMarkers.includes(marker))).toBe(true)
          expect(attacked).toEqual([])
      }
    }
    // Clear is the only outcome in which the patient's own cells carry everything the donor's do.
    for (const { outcome, donorMarkers, patientMarkers } of reactions)
      expect(donorMarkers.every((marker) => patientMarkers.includes(marker))).toBe(outcome === 'clear')
  })

  it('leaves the antibodies that fit nothing floating free, which is every one unless there is an attack', () => {
    expect(blood.freeAntibodies(blood.reaction('A+', 'O+'))).toEqual(['B'])
    expect(blood.freeAntibodies(blood.reaction('AB+', 'O+'))).toEqual([])
    for (const one of reactions) {
      const free = blood.freeAntibodies(one)
      expect([...free, ...one.attacked].sort()).toEqual(one.patientAntibodies)
      for (const marker of free) expect(one.donorMarkers).not.toContain(marker)
    }
  })

  it('has no antibodies to A or B in the plasma of AB patients only, and no A, B or D on O negative cells only', () => {
    expect(BLOOD_GROUPS.filter((group) => blood.antibodies(group).length === 0)).toEqual(['AB-', 'AB+'])
    expect(BLOOD_GROUPS.filter((group) => blood.markers(group).length === 0)).toEqual(['O-'])
  })

  it('shares six places on a rim evenly between the markers of every group that has any', () => {
    for (const group of BLOOD_GROUPS) if (group !== 'O-') expect(6 % blood.markers(group).length).toBe(0)
    expect(blood.markers('O-')).toEqual([])
  })
})

describe('figure 4, Count the rare ones', () => {
  const crowd = blood.makeCrowd()

  it('counts the eight groups as 2, 35, 1, 22, 2, 31, 0 and 7', () => {
    expect(Object.values(blood.allocate(100))).toEqual([2, 35, 1, 22, 2, 31, 0, 7])
    expect(perGroup((group) => crowd.filter((one) => one === group).length)).toEqual([2, 35, 1, 22, 2, 31, 0, 7])
  })

  it.each([
    ['O-', 2, '2.0'],
    ['O+', 37, '37.1'],
    ['A-', 3, '3.2'],
    ['A+', 60, '60.0'],
    ['B-', 4, '3.7'],
    ['B+', 70, '69.4'],
    ['AB-', 5, '5.4'],
    ['AB+', 100, '100.0'],
  ] as const)('%s: %i in 100 can give, %s% of the study', (patient, count, percent) => {
    const result = blood.countCrowd(crowd, patient)
    expect([result.count, result.percent.toFixed(1)]).toEqual([count, percent])
  })

  it('puts the two O negative people in the second row, sixth, and the fourth row, eighth', () => {
    const at = crowd.flatMap((group, i) => (group === 'O-' ? [[Math.floor(i / 10) + 1, (i % 10) + 1]] : []))
    expect(at).toEqual([[2, 6], [4, 8]])
  })

  it('quotes the study as published: 9,686 donors, four letters and two signs', () => {
    const { donors, abo, rh } = blood.DONOR_STUDY
    const percent = (count: number) => ((100 * count) / donors).toFixed(2)
    expect(donors).toBe(9686)
    expect([abo.O, abo.B, abo.A, abo.AB].map(percent)).toEqual(['37.12', '32.26', '22.88', '7.74'])
    expect([rh.positive, rh.negative].map(percent)).toEqual(['94.61', '5.39'])
  })

  it('makes O negative 1 donor in 50, and AB negative 1 in 240: eight classrooms of thirty', () => {
    expect([Math.round(100 / blood.groupShare('O-')), Math.round(100 / blood.groupShare('AB-'))]).toEqual([50, 240])
    expect(8 * 30).toBe(240)
    // The chance that a random crowd of 100 holds no AB negative person is about two in three.
    expect(((1 - blood.groupShare('AB-') / 100) ** 100).toFixed(2)).toBe('0.66')
  })

  it('picks a verdict and a caption that are true for every patient', () => {
    const both = ({ verdict, caption }: ReturnType<typeof blood.crowdWords>) => `${verdict}, ${caption}`
    expect(perGroup((patient) => both(blood.crowdWords(crowd, patient)))).toEqual([
      'some, own-group', 'some, one-letter', 'some, negatives', 'some, two-letters',
      'some, negatives', 'some, two-letters', 'some, own-group-absent', 'all, everybody',
    ])
    const lettered = (...letters: string[]) => BLOOD_GROUPS.filter((group) => letters.includes(blood.splitGroup(group)[0]))
    for (const patient of BLOOD_GROUPS) {
      const { verdict, caption } = blood.crowdWords(crowd, patient)
      const { count } = blood.countCrowd(crowd, patient)
      expect(verdict === 'all').toBe(count === crowd.length)
      // "None of them AB negative", and no other caption hides that the patient's own group is missing.
      expect(caption === 'own-group-absent').toBe(!crowd.includes(patient))
      // Whom each caption names, and nobody besides them can give.
      const named = {
        'own-group': [patient],
        negatives: ['O-', patient],
        'one-letter': lettered('O'),
        'two-letters': lettered('O', blood.splitGroup(patient)[0]),
        'own-group-absent': blood.donorsFor(patient),
        everybody: BLOOD_GROUPS,
      }[caption]
      expect(blood.donorsFor(patient)).toEqual(named)
      // "Only the 2 O negative people" and "has 5 possible donors here" need more than one.
      expect(count).toBeGreaterThan(1)
    }
  })
})

describe('figure 5, Apply the rules', () => {
  const now = blood.CLOCK.now
  const without = (...off: Rule[]) =>
    blood.applyRules('O+', DONORS, { now, rules: RULES.filter((rule) => !off.includes(rule)) })
  const start = without()
  /** Every setting of the six switches. */
  const settings = Array.from({ length: 64 }, (_, bits) => RULES.filter((_, i) => (bits >> i) & 1))
  const atRest = blood.standings(start, null, now)

  it('starts with 64 of 111, and 47 stopped', () => {
    expect([start.eligible, start.donors.length, start.donors.length - start.eligible]).toEqual([64, 111, 47])
  })

  it('names first rule 1 for 13 people, 2 for 4, 3 for 11, 4 for 14, 5 for 3 and 6 for 2', () => {
    expect(blood.firstStops(atRest)).toEqual([13, 4, 11, 14, 3, 2].map((people, i) => ({ number: i + 1, people })))
    expect(blood.ruleNumber('gap')).toBe(4)
  })

  it('counts everybody once in its description, and leaves out a rule that stops nobody first', () => {
    for (const rules of settings) {
      const result = blood.applyRules('O+', DONORS, { now, rules })
      const stops = blood.firstStops(blood.standings(result, null, now))
      expect(stops.reduce((sum, { people }) => sum + people, result.eligible)).toBe(111)
      expect(stops.map(({ number }) => number)).toEqual(rules.map(blood.ruleNumber))
      // So "no rule is on" and "all of them can be asked" are the same state.
      expect(result.eligible === 111).toBe(rules.length === 0)
    }
    const people = blood.firstStops(blood.standings(without('gap'), 'gap', now)).map((rule) => rule.people)
    expect(people).toEqual([13, 4, 11, 7, 2])
  })

  it('draws these digits in the circles, 0 for a plain ring, 12 to a row on a phone', () => {
    expect(atRest.map(({ number }) => number).join('').match(/.{1,12}/g)).toEqual([
      ...['103000000100', '044003003000', '100004000003', '123033140504', '050024300020'],
      ...['100430006100', '350400040014', '001603101400', '014040000001', '420'],
    ])
  })

  it('counts who breaks each rule, and who only that rule stops: the wait leads both lists', () => {
    expect(RULES.map((rule) => [rule, start.rules[rule].breaks, start.rules[rule].onlyThis])).toEqual([
      ['approved', 13, 9],
      ['age', 5, 2],
      ['weight', 13, 8],
      ['gap', 17, 10],
      ['haemoglobin', 11, 3],
      ['tests', 2, 2],
    ])
  })

  it.each([
    ['approved', 73],
    ['age', 66],
    ['weight', 72],
    ['gap', 74],
    ['haemoglobin', 67],
    ['tests', 66],
  ] as const)('with only %s switched off leaves %i of 111', (rule, left) => {
    expect(without(rule).eligible).toBe(left)
  })

  it('with the wait and the haemoglobin limit both off leaves 81, 7 of them held back by the second', () => {
    const both = without('gap', 'haemoglobin')
    expect([both.eligible, both.rules.haemoglobin.onlyThis]).toEqual([81, 7])
  })

  it('with every rule off leaves all 111, 17 of whom gave blood too recently', () => {
    const none = without(...RULES)
    expect([none.eligible, none.rules.gap.breaks]).toEqual([111, 17])
  })

  it('changes by at least 2 people whichever switch is flipped, in all 64 settings', () => {
    const least = RULES.map((rule) =>
      Math.min(...settings.map((rules) => blood.applyRules('O+', DONORS, { now, rules }).rules[rule].onlyThis)),
    )
    expect(least).toEqual([9, 2, 8, 10, 3, 2])
  })

  it('brings back as many people as the caption says, each with the number of the last switch, in every setting', () => {
    for (const rules of settings) {
      const result = blood.applyRules('O+', DONORS, { now, rules })
      for (const last of RULES) {
        const people = blood.standings(result, last, now)
        const back = people.filter(({ state }) => state === 'back')
        // Switching a rule on brings nobody back.
        expect(back).toHaveLength(rules.includes(last) ? 0 : result.rules[last].onlyThis)
        expect(back.every(({ number }) => number === blood.ruleNumber(last))).toBe(true)
        expect(people.filter(({ state }) => state === 'stopped')).toHaveLength(111 - result.eligible)
      }
    }
  })

  it('has one caption for each state: all on, all off, and what the last switch did in between', () => {
    expect(blood.rulesCaption(RULES, null)).toBe('all-on')
    for (const on of settings)
      for (const last of RULES) {
        const between = on.includes(last) ? 'on' : 'off'
        expect(blood.rulesCaption(on, last)).toBe(on.length === 6 ? 'all-on' : on.length === 0 ? 'all-off' : between)
      }
  })

  it('keeps 16 people among the 64 who have a result missing, because that stops nobody', () => {
    expect(start.donors.filter(({ result }) => result.unscreened)).toHaveLength(16)
  })

  it('prints these limits in the key', () => {
    expect(blood.LIMITS).toEqual({ minAge: 18, maxAge: 65, minWeightKg: 50 })
    expect([blood.donationIntervalDays('MALE'), blood.donationIntervalDays('FEMALE')]).toEqual([90, 120])
    expect([blood.minHaemoglobin('MALE'), blood.minHaemoglobin('FEMALE')].map((g) => g.toFixed(1))).toEqual(['13.0', '12.5'])
  })

  it('compares the waits as the prose does: about four donations a year against three', () => {
    expect([365 / 90, 365 / 120].map(Math.round)).toEqual([4, 3])
  })
})

describe('figure 6, Widen the search', () => {
  const search = (group: BloodGroup) => blood.escalate(critical(group), DONORS, blood.CLOCK)

  it.each([
    ['O-', [0, 10, 20, 30], [1, 2, 1, 1], [1, 3, 4, 5]],
    ['O+', [0, 60, 70, 80], [10, 10, 10, 10], [28, 51, 58, 64]],
    ['A-', [0, 10, 20, 30], [1, 3, 3, 1], [1, 4, 7, 8]],
    ['A+', [0, 60, 70, 80], [10, 10, 10, 10], [44, 78, 92, 104]],
    ['B-', [0, 10, 20, 30], [1, 5, 1, 2], [1, 6, 7, 9]],
    ['B+', [0, 60, 70, 80], [10, 10, 10, 10], [56, 102, 119, 134]],
    ['AB-', [0, 10, 20, 30], [2, 6, 3, 2], [2, 8, 11, 13]],
    ['AB+', [0, 60, 70, 80], [10, 10, 10, 10], [76, 142, 168, 190]],
  ] as const)('%s: at minutes %j asks %j, with %j inside the circle', (group, minutes, asked, inside) => {
    const { steps } = search(group)
    expect(steps.map((step) => step.radiusKm)).toEqual([10, 35, 70, 100])
    expect(steps.map((step) => step.minute)).toEqual(minutes)
    expect(steps.map((step) => step.alerted.length)).toEqual(asked)
    expect(steps.map((step) => step.inCircle)).toEqual(inside)
  })

  it('asks 1, 3, 4 and then 5 people for O negative, which is everyone who passes, and 40 for each positive group', () => {
    expect(search('O-').steps.map((step) => step.alertedTotal)).toEqual([1, 3, 4, 5])
    const totals = (groups: readonly BloodGroup[]) => groups.map((group) => search(group).steps[3]!.alertedTotal)
    expect(totals(NEGATIVE)).toEqual([5, 8, 9, 13])
    expect(totals(NEGATIVE)).toEqual(NEGATIVE.map((group) => askable(group).length))
    expect(totals(POSITIVE)).toEqual([40, 40, 40, 40])
  })

  it('asks at most 10 people a step for two units', () => {
    expect(search('O-').batchSize).toBe(10)
  })

  it('calls the first circle thin for the four Rh negative groups only, and up to 5 people', () => {
    expect(BLOOD_GROUPS.filter((group) => search(group).thinPool)).toEqual([...NEGATIVE])
    expect([5, 6].map((people) => blood.isThinPool('critical', people))).toEqual([true, false])
    expect([search('O-'), search('O+')].map((one) => one.steps[0]!.waitMinutes)).toEqual([10, 60])
  })

  it('fits every group on a 90 minute axis', () => {
    expect(perGroup((group) => search(group).endMinute)).toEqual([40, 90, 40, 90, 40, 90, 40, 90])
  })

  it('asks its first ten at once for a common group, at 70 km for AB negative, and never for the other three', () => {
    expect(perGroup((group) => search(group).batchFilledAt)).toEqual([null, 0, null, 0, null, 0, 2, 0])
  })

  it('reaches new ground at every step for a rare group, but asks O positive people it had already circled', () => {
    /** People asked at each later step who live inside the circle before it. */
    const insideOldCircle = (group: BloodGroup) => {
      const { steps } = search(group)
      return steps.slice(1).map((step, i) => step.alerted.filter((one) => one.distanceKm <= steps[i]!.radiusKm).length)
    }
    for (const group of NEGATIVE) expect(insideOldCircle(group)).toEqual([0, 0, 0])
    expect(POSITIVE.map(insideOldCircle)).toEqual([[8, 10, 10], [10, 10, 10], [9, 10, 10], [10, 10, 10]])
  })

  it('leaves 24 people for O positive who are inside the last circle and are never asked', () => {
    const last = search('O+').steps[3]!
    expect(last.inCircle - last.alertedTotal).toBe(24)
  })

  it('asks nobody for O negative who lives further out than 90.5 km', () => {
    expect(Math.max(...search('O-').steps.flatMap((step) => step.alerted.map((one) => one.distanceKm)))).toBe(90.5)
  })

  it('searches about 12 times the area from 10 to 35 km, and 4 times from 35 to 70', () => {
    expect([(35 / 10) ** 2, (70 / 35) ** 2]).toEqual([12.25, 4])
  })

  it('stops at 100 km, and then production asks facilities', () => {
    expect(blood.LADDER).toMatchObject({ maxDonorRadiusKm: 100, broadcastRadiusKm: 150 })
  })

  /** How the 300 donors are drawn at a step. */
  const drawnAt = (group: BloodGroup, step: number) => {
    const found = search(group)
    const { outcomes } = blood.match({ ...critical(group), radiusKm: found.steps[step]!.radiusKm }, DONORS, blood.CLOCK)
    const parts = outcomes.map((outcome) => blood.searchPart(outcome, found, step))
    return Object.fromEntries((['found', 'asked', 'waiting', 'out', 'wrong'] as const).map((part) => [part, parts.filter((one) => one === part).length]))
  }

  it('draws 1 person asked now, 5 dashed rings and 294 dots at the start, and everyone asked at the end', () => {
    expect(drawnAt('O-', 0)).toEqual({ found: 1, asked: 0, waiting: 0, out: 5, wrong: 294 })
    expect(drawnAt('O-', 1)).toEqual({ found: 2, asked: 1, waiting: 0, out: 3, wrong: 294 })
    expect(drawnAt('O-', 3)).toEqual({ found: 1, asked: 4, waiting: 0, out: 1, wrong: 294 })
    expect(drawnAt('O+', 0)).toEqual({ found: 10, asked: 0, waiting: 18, out: 83, wrong: 189 })
  })

  it('draws as many people asked now, asked earlier and not asked as the description says, at every step of every group', () => {
    for (const group of BLOOD_GROUPS)
      search(group).steps.forEach(({ alerted, alertedTotal, inCircle }, step) =>
        expect(drawnAt(group, step)).toMatchObject({
          found: alerted.length,
          asked: alertedTotal - alerted.length,
          waiting: inCircle - alertedTotal,
        }),
      )
  })

  it('leaves people in the circle who are not asked for the positive groups only: 18, 31, 28 and 24 for O positive', () => {
    const waiting = (group: BloodGroup) => search(group).steps.map((step) => step.inCircle - step.alertedTotal)
    for (const group of NEGATIVE) expect(waiting(group)).toEqual([0, 0, 0, 0])
    expect(POSITIVE.map(waiting)).toEqual([[18, 31, 28, 24], [34, 58, 62, 64], [46, 82, 89, 94], [66, 122, 138, 150]])
  })

  it('picks a caption that is true at every step of every group', () => {
    const captions = (group: BloodGroup) => search(group).steps.map((_, step) => blood.searchCaption(search(group), step))
    for (const group of NEGATIVE) expect(captions(group)).toEqual(['thin', 'new', 'new', 'lastNew'])
    expect(POSITIVE.map(captions)).toEqual([
      ['full', 'mostlyOld', 'old', 'lastOld'],
      ['full', 'old', 'old', 'lastOld'],
      ['full', 'mostlyOld', 'old', 'lastOld'],
      ['full', 'old', 'old', 'lastOld'],
    ])
    for (const group of BLOOD_GROUPS) {
      const { steps } = search(group)
      steps.forEach(({ alerted, inCircle }, step) => {
        const old = step && alerted.filter((one) => one.distanceKm <= steps[step - 1]!.radiusKm).length
        switch (blood.searchCaption(search(group), step)) {
          case 'thin':
            return expect(inCircle).toBeLessThanOrEqual(blood.THIN_MOST)
          case 'full':
            // "The first 10 get the request now", so there have to be more than ten.
            return expect([inCircle > 10, alerted.length]).toEqual([true, 10])
          case 'new':
          case 'lastNew':
            return expect(old).toBe(0)
          case 'mostlyOld':
            return expect([old > alerted.length / 2, old < alerted.length]).toEqual([true, true])
          case 'old':
          case 'lastOld':
            return expect(old).toBe(alerted.length)
        }
      })
    }
  })

  it('would wait an hour with one person more than its caption says', () => {
    expect([blood.THIN_MOST, blood.THIN_MOST + 1].map((people) => blood.isThinPool('critical', people))).toEqual([true, false])
  })

  it('counts "so far" up to the last circle, and "in all" there', () => {
    expect(search('O-').steps.map((_, step) => blood.searchVerdict(search('O-'), step))).toEqual(['soFar', 'soFar', 'soFar', 'inAll'])
  })
})

describe('figure 7, Run the whole request', () => {
  const run = (group: BloodGroup, percent: number, seed: number, donors: readonly Donor[] = DONORS, hospital: Point = CITY) =>
    blood.simulate(critical(group, hospital), donors, { ...blood.CLOCK, assumedResponseRate: percent / 100, seed })
  /** What the figure prints: minute, km and place of the first yes, the widest circle, and the sieve. */
  const shown = ({ confirmed, steps, funnel }: blood.Simulation) => [
    confirmed && [Math.round(confirmed.yesMinute), Math.round(confirmed.distanceKm), nearestPlace(confirmed.donor).id],
    steps.at(-1)!.radiusKm,
    Object.values(funnel),
  ]

  it('starts with a first yes after 25.7 minutes, 54.3 km away in the middle town, from the fourth person asked', () => {
    const start = run('O-', 20, 2)
    expect(start.confirmed).toMatchObject({ yesMinute: 25.7, distanceKm: 54.3 })
    expect(shown(start)).toEqual([[26, 54, 'town-2'], 70, [300, 6, 5, 4, 4, 1, 1]])
    expect(start.funnel).toMatchObject({ inRadius: 4, alerted: 4 })
  })

  it('moves to 39.8 minutes and the far town on the next press', () => {
    const next = run('O-', 20, 3)
    expect(next.confirmed).toMatchObject({ yesMinute: 39.8, distanceKm: 90.5 })
    expect(shown(next)).toEqual([[40, 91, 'town-3'], 100, [300, 6, 5, 5, 5, 1, 1]])
  })

  it('shows these on the three presses after that, the last with one person asked', () => {
    expect([4, 5, 6].map((seed) => shown(run('O-', 20, seed)))).toEqual([
      [[15, 31, 'town-1'], 35, [300, 6, 5, 3, 3, 1, 1]],
      [[9, 7, 'city'], 10, [300, 6, 5, 1, 1, 1, 1]],
      [[16, 31, 'town-1'], 35, [300, 6, 5, 3, 3, 2, 1]],
    ])
  })

  it('ends with nobody at a rate of 0, whatever the group and the seed: 100 km, and 5 people asked for O negative', () => {
    for (const group of BLOOD_GROUPS)
      for (let seed = 1; seed <= 20; seed++) {
        const { confirmed, steps, funnel } = run(group, 0, seed)
        expect([confirmed, steps.at(-1)!.radiusKm, funnel.sayYes, funnel.confirmed]).toEqual([null, 100, 0, 0])
      }
    expect(shown(run('O-', 0, 2))).toEqual([null, 100, [300, 6, 5, 5, 5, 0, 0]])
  })

  it('turns to nobody for O negative at 5% on the first screen, and to a yes from the city for O positive', () => {
    expect(shown(run('O-', 5, 2))).toEqual([null, 100, [300, 6, 5, 5, 5, 0, 0]])
    expect(shown(run('O+', 5, 2))).toEqual([[18, 3, 'city'], 10, [300, 111, 64, 28, 10, 1, 1]])
  })

  it('ends with nobody in about a third of O negative runs at 20%, and gives a middle first yes at about 20 minutes', () => {
    /** Seeds 1 to 1,000 from the city. Only the people who suit the patient are passed in, which changes no answer. */
    const thousand = (group: BloodGroup, percent: number) => {
      const people = DONORS.filter((donor) => blood.compatible(donor.group, group))
      const minutes = Array.from({ length: 1000 }, (_, i) => run(group, percent, i + 1, people).confirmed?.yesMinute)
      const yes = minutes.filter((minute) => minute !== undefined).sort((a, b) => a - b)
      return { nobody: 1000 - yes.length, median: yes[Math.floor(yes.length / 2)] }
    }
    expect(thousand('O-', 20)).toEqual({ nobody: 325, median: 19.5 })
    expect([thousand('O-', 10).nobody, thousand('O-', 5).nobody, thousand('O+', 5).nobody]).toEqual([587, 765, 134])
    // The same shares by arithmetic: 5 people, or 40, none of whom says yes.
    expect([0.8 ** 5, 0.9 ** 5, 0.95 ** 5, 0.95 ** 40].map((share) => share.toFixed(2))).toEqual(['0.33', '0.59', '0.77', '0.13'])
  })

  it('never makes the first yes later when the slider goes up, over its 21 stops', () => {
    for (const group of ['O-', 'O+'] as const)
      for (let seed = 1; seed <= 12; seed++) {
        const minutes = Array.from({ length: 21 }, (_, i) => run(group, i * 5, seed).confirmed?.yesMinute ?? Infinity)
        expect(minutes).toEqual([...minutes].sort((a, b) => b - a))
      }
  })

  it('has at least 3 people who can be asked within 100 km of every place the pin can stand, for every group', () => {
    // The whole space, 0.1 km apart, for O negative. Everyone it finds suits every other patient too.
    const suitable = askable('O-')
    let least = Infinity
    for (const place of pinPlaces(10)) {
      let found = 0
      for (const donor of suitable) if (blood.distanceKm(place, donor) <= 100) found++
      least = Math.min(least, found)
    }
    expect(least).toBe(3)
    for (const group of BLOOD_GROUPS) expect(askable(group)).toEqual(expect.arrayContaining(suitable))
  })

  it('can print "1 minute" but not 0, and can put the first yes less than 1 km away', () => {
    expect(Math.round(blood.ASSUMED_REPLY.minMinutes)).toBe(1)
    const beside = askable('O-').find((donor) => blood.distanceKm(CITY, donor) === 6.6)!
    expect(run('O-', 100, 2, DONORS, { x: beside.x, y: beside.y }).confirmed!.distanceKm).toBe(0)
  })

  it('gets its first yes after 16 minutes, from the middle town, for a hospital in the far town', () => {
    const from = (x: number, y: number) => run('O-', 20, 2, DONORS, { x, y })
    expect(shown(from(126, 26))).toEqual([[16, 59, 'town-2'], 70, [300, 6, 5, 4, 4, 1, 1]])
    // The minutes and the circle are the same wherever a drag lands within 2 km of it.
    for (const x of [124, 125, 126, 127, 128])
      for (const y of [24, 25, 26, 27, 28]) {
        const { confirmed, steps } = from(x, y)
        expect([Math.round(confirmed!.yesMinute), steps.at(-1)!.radiusKm]).toEqual([16, 70])
      }
  })

  /** What figure 7 draws: how many people stand in each state, as the figure counts them. */
  const stagesOf = (group: BloodGroup, percent: number, seed: number, hospital: Point = CITY) => {
    const result = run(group, percent, seed, DONORS, hospital)
    const { outcomes } = blood.match({ ...critical(group, hospital), radiusKm: result.steps.at(-1)!.radiusKm }, DONORS, blood.CLOCK)
    const stages = blood.runStages(result, outcomes)
    const count = (stage: blood.RunStage) => stages.filter((one) => one === stage).length
    return { result, stages, count, yes: outcomes[stages.indexOf('first-yes')]?.donor.id }
  }

  it('draws 3 people asked without a yes on the first screen, 1 ruled out and nobody waiting in the circle', () => {
    const { count } = stagesOf('O-', 20, 2)
    expect((['first-yes', 'asked', 'not-asked', 'ineligible', 'too-far', 'incompatible'] as const).map(count)).toEqual([1, 3, 0, 1, 1, 294])
    // O positive finds its first yes among the first ten, with 18 people in the circle whom nobody had to ask.
    const common = stagesOf('O+', 20, 2)
    expect((['first-yes', 'asked', 'not-asked'] as const).map(common.count)).toEqual([1, 9, 18])
  })

  it('draws as many people in each state as the sieve counts, for every group, place and rate it tries', () => {
    for (const group of BLOOD_GROUPS)
      for (const place of blood.MAP.places)
        for (const percent of [0, 20, 100])
          for (const seed of [2, 3]) {
            const { result, count, yes } = stagesOf(group, percent, seed, place)
            const { funnel, confirmed } = result
            expect(count('first-yes')).toBe(funnel.confirmed)
            expect(yes).toBe(confirmed?.donor.id)
            expect(count('asked') + count('first-yes')).toBe(funnel.alerted)
            expect(count('not-asked')).toBe(funnel.inRadius - funnel.alerted)
            expect(count('incompatible')).toBe(funnel.donors - funnel.compatible)
            expect(count('ineligible')).toBe(funnel.compatible - funnel.eligible)
            expect(count('too-far')).toBe(funnel.eligible - funnel.inRadius)
          }
  })

  it('says "nobody ever" at a rate of 0 only, and otherwise that another run may find somebody', () => {
    const caption = (percent: number, seed: number) => blood.runCaption(run('O-', percent, seed), percent / 100)
    expect([caption(20, 2), caption(20, 8), caption(5, 2), caption(0, 2)]).toEqual(['first-yes', 'nobody', 'nobody', 'nobody-ever'])
    // Another run can find somebody even at the lowest rate above 0 that the slider has.
    expect(Array.from({ length: 20 }, (_, i) => caption(5, i + 1))).toContain('first-yes')
  })

  it('names the middle town, and after one press the far town, as the home of the first yes', () => {
    expect(blood.whereabouts(run('O-', 20, 2).confirmed!.donor)).toEqual({ place: 'town-2', km: null })
    expect(blood.whereabouts(run('O-', 20, 3).confirmed!.donor)).toEqual({ place: 'town-3', km: null })
  })

  it('would have waited an hour for O negative at 35 km and high urgency, which is why it starts at 10 and critical', () => {
    const first = blood.escalate({ ...critical('O-'), radiusKm: 35, urgency: 'high' }, DONORS, blood.CLOCK).steps[0]!
    expect([first.inCircle, first.waitMinutes]).toEqual([3, 60])
  })
})
