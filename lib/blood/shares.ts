// Not ported. Haemologix's simulator holds its own shares, but they have no source.
import { createRandom } from '@/lib/random'
import { compatible } from './compatibility'
import { BLOOD_GROUPS, type BloodGroup, type Component } from './types'

/**
 * Donors counted in five Indian cities, samples from July 2009 to June 2011. Agrawal A and others, "ABO and Rh (D)
 * group distribution and gene frequency; the first multicentric study in India", Asian Journal of Transfusion
 * Science 2014; 8(2):121-125, table 4. https://pmc.ncbi.nlm.nih.gov/articles/PMC4140055/ They are blood donors,
 * not a sample of the population.
 */
export const DONOR_STUDY = {
  donors: 9686,
  abo: { O: 3595, A: 2216, B: 3125, AB: 750 },
  rh: { positive: 9164, negative: 522 },
} as const

/**
 * Figure 4. A group's share of the study's donors, in percent and not rounded. The study gives the letters and the
 * signs apart. Multiplying them is our own calculation, which assumes one does not depend on the other: say so.
 */
export function groupShare(group: BloodGroup): number {
  const letters = group.slice(0, -1) as keyof typeof DONOR_STUDY.abo
  const { donors, abo, rh } = DONOR_STUDY
  return (100 * abo[letters] * (group.endsWith('+') ? rh.positive : rh.negative)) / (donors * donors)
}

/**
 * Splits a crowd of `total` people into the eight groups by the study's shares, with the largest remainder method.
 * For 100 people AB- gets nobody, which is right: it is about 1 donor in 240.
 */
export function allocate(total: number): Record<BloodGroup, number> {
  const exact = BLOOD_GROUPS.map((group) => ({ group, people: (groupShare(group) * total) / 100 }))
  const result = Object.fromEntries(exact.map(({ group, people }) => [group, Math.floor(people)])) as Record<
    BloodGroup,
    number
  >
  const spare = total - Object.values(result).reduce((sum, count) => sum + count, 0)
  const byRemainder = [...exact].sort((a, b) => (b.people % 1) - (a.people % 1))
  for (const { group } of byRemainder.slice(0, spare)) result[group]++
  return result
}

/** A list with every person's group, in a seeded random order. */
export const shuffledGroups = (total: number, seed: number): BloodGroup[] => {
  const counts = allocate(total)
  return createRandom(seed).shuffle(BLOOD_GROUPS.flatMap((group) => Array<BloodGroup>(counts[group]).fill(group)))
}

/** Figure 4's 100 people, one group per dot, in a fixed mixed order. The crowd never changes, only who can give. */
export const makeCrowd = (seed = 4): BloodGroup[] => shuffledGroups(100, seed)

/** Who in a crowd can give to one patient. */
export interface CrowdCount {
  /** One per person, in the crowd's order. */
  canGive: boolean[]
  /** How many can give: the number of matched dots. */
  count: number
  /** The same from the unrounded shares, in percent of the study's donors. Differs from `count` by rounding only. */
  percent: number
}

/** Figure 4. Marks the people in a crowd whose blood suits a patient. */
export function countCrowd(
  crowd: readonly BloodGroup[],
  patient: BloodGroup,
  component: Component = 'red-cells',
): CrowdCount {
  const canGive = crowd.map((donor) => compatible(donor, patient, component))
  const percent = BLOOD_GROUPS.filter((donor) => compatible(donor, patient, component)).reduce(
    (sum, donor) => sum + groupShare(donor),
    0,
  )
  return { canGive, count: canGive.filter(Boolean).length, percent }
}
