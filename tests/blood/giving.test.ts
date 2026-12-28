import { describe, expect, it } from 'vitest'
import { list } from '@/kit/format'
import * as blood from '@/lib/blood'
import { BLOOD_GROUPS, type BloodGroup, type Component } from '@/lib/blood'
import { bloodDonorFigure2 as words } from '@/strings/en'

const COMPONENTS = ['red-cells', 'plasma'] as const
const letterOf = (group: BloodGroup) => blood.splitGroup(group)[0]
const givesTo = (donor: BloodGroup, component: Component) =>
  BLOOD_GROUPS.filter((patient) => blood.compatible(donor, patient, component))
/** The patients whose state shows a caption. */
const shownFor = (component: Component, end: string) =>
  BLOOD_GROUPS.filter((patient) => blood.givingCaption(patient, component) === `${component}-${end}`)

describe('the caption of figure 2', () => {
  it('has these states for red cells', () => {
    expect(shownFor('red-cells', 'own')).toEqual(['O-'])
    expect(shownFor('red-cells', 'some')).toEqual(['O+', 'A-', 'A+', 'B-', 'B+', 'AB-'])
    expect(shownFor('red-cells', 'all')).toEqual(['AB+'])
  })

  it('has these states for plasma', () => {
    expect(shownFor('plasma', 'all')).toEqual(['O-', 'O+'])
    expect(shownFor('plasma', 'some')).toEqual(['A-', 'A+', 'B-', 'B+'])
    expect(shownFor('plasma', 'own')).toEqual(['AB-', 'AB+'])
  })

  it('says "only from" and "can go to all eight" where both hold', () => {
    for (const component of COMPONENTS)
      for (const patient of shownFor(component, 'own'))
        for (const donor of blood.donorsFor(patient, component)) {
          expect(letterOf(donor)).toBe(letterOf(patient))
          expect(givesTo(donor, component)).toHaveLength(8)
        }
  })

  it('says that the plus or minus makes no difference to plasma, which holds for the donor and for the patient', () => {
    const flip = (group: BloodGroup) => `${letterOf(group)}${group.endsWith('+') ? '-' : '+'}` as BloodGroup
    for (const patient of BLOOD_GROUPS) {
      const donors = blood.donorsFor(patient, 'plasma')
      expect(blood.donorsFor(flip(patient), 'plasma')).toEqual(donors)
      expect(donors.map(flip).sort()).toEqual([...donors].sort())
    }
  })

  it('prints these sentences for a patient who can take from some of the groups', () => {
    const red = (patient: BloodGroup) =>
      words.caption['red-cells-some'](words.groups[patient], list(blood.donorsFor(patient).map((donor) => words.groups[donor])))
    expect(red('A+')).toBe('An A positive patient can take red cells from O negative, O positive, A negative and A positive donors.')
    expect(red('B-')).toBe('A B negative patient can take red cells from O negative and B negative donors.')
    expect(words.caption['plasma-some']('A', 'A and AB')).toBe(
      'An A patient can take plasma from A and AB donors, and the plus or minus makes no difference.',
    )
    expect(words.caption['plasma-some']('B', 'B and AB')).toMatch(/^A B patient can take plasma from B and AB donors,/)
  })
})

describe('the brackets of figure 2', () => {
  it('mark one full row and one full column for red cells, and two of each for plasma', () => {
    expect(blood.suitsAll('red-cells')).toEqual({ donors: ['O-'], patients: ['AB+'] })
    expect(blood.suitsAll('plasma')).toEqual({ donors: ['AB-', 'AB+'], patients: ['O-', 'O+'] })
  })

  it('can each be one bracket, because the rows and the columns they mark lie side by side', () => {
    for (const component of COMPONENTS)
      for (const groups of Object.values(blood.suitsAll(component))) {
        const places = groups.map((group) => BLOOD_GROUPS.indexOf(group))
        expect(places.at(-1)! - places[0]!).toBe(places.length - 1)
      }
  })
})

describe('the verdict of figure 2', () => {
  it('counts the groups that can give, by patient', () => {
    const verdicts = (component: Component) => BLOOD_GROUPS.map((patient) => words.verdict(blood.donorsFor(patient, component).length))
    const of = (count: number) => `${count} of the 8 groups can give`
    expect(verdicts('red-cells')).toEqual([of(1), of(2), of(2), of(4), of(2), of(4), of(4), 'All 8 groups can give'])
    expect(verdicts('plasma')).toEqual([...Array(2).fill('All 8 groups can give'), ...Array(4).fill(of(4)), of(2), of(2)])
  })
})
