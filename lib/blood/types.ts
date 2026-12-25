// Shared types for lib/blood. The shapes are Canvas's own; the names of the values follow production.

/** The two halves of a group, in the order a reader picks them in. */
export const LETTERS = ['A', 'B', 'AB', 'O'] as const
export const SIGNS = ['+', '-'] as const
export type Letter = (typeof LETTERS)[number]
export type Sign = (typeof SIGNS)[number]

/** The eight common groups. An ASCII hyphen stands for the minus sign: swap it for a real one only when displaying. */
export type BloodGroup = `${Letter}${Sign}`

/** The order every table, grid and list in this library uses. */
export const BLOOD_GROUPS: readonly BloodGroup[] = ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+']

/** Whether a string is one of the eight groups, for input that did not come from BLOOD_GROUPS. */
export const isBloodGroup = (value: string): value is BloodGroup => (BLOOD_GROUPS as readonly string[]).includes(value)

/** 'AB-' is ['AB', '-']. */
export const splitGroup = (group: BloodGroup) => [group.slice(0, -1), group.slice(-1)] as [Letter, Sign]

/** What is being given. Production matches red cells only; plasma is figures 2 and 4. */
export type Component = 'red-cells' | 'plasma'

/** Production's `SexForInterval`. It decides the donation gap and the haemoglobin floor, nothing else. */
export type Sex = 'MALE' | 'FEMALE' | 'UNKNOWN'

/** How urgent a hospital says its request is. */
export type Urgency = 'critical' | 'high' | 'medium' | 'low'

/** The five infections that production looks for in a donor's past results. */
export type InfectionTest = 'hiv' | 'hepatitisB' | 'hepatitisC' | 'syphilis' | 'malaria'

/**
 * A place on the invented map, in kilometres. x runs right from the left edge (0 to MAP.widthKm) and y runs down
 * from the top edge (0 to MAP.heightKm), so a figure turns kilometres into drawing units with one scale and no flip.
 */
export interface Point {
  x: number
  y: number
}

/** An invented donor, with what the eligibility rules and the score read. Times are epoch milliseconds. */
export interface Donor extends Point {
  /** 1 to 300, unique. Also breaks ties in the ranking. */
  id: number
  group: BloodGroup
  /** Only APPROVED donors can be matched. */
  status: 'APPROVED' | 'PENDING'
  dateOfBirth: number
  sex: Sex
  /** Null when not recorded, which production treats as not eligible. */
  weightKg: number | null
  /** Body mass index. Scoring only. */
  bmi: number | null
  /** Null when this person has never donated. */
  lastDonation: number | null
  /** g/dL. Null when never measured: the donor stays eligible but counts as unscreened. */
  haemoglobin: number | null
  /** Past results. NEGATIVE passes, null means no result on file, and anything else excludes the donor. */
  tests: Record<InfectionTest, string | null>
  /** Scoring only. Null when unknown. */
  recentVaccination: boolean | null
  /** Whether any medicine is on record. Scoring only. */
  onMedicine: boolean
  /** How this person met earlier alerts. Scoring only. */
  history: {
    alerts: number
    accepted: number
    /** Mean minutes to reply, or null with no reply on record. */
    averageReplyMinutes: number | null
  }
}

/** The time a figure pretends it is. The library never reads a clock, so every caller passes one. */
export interface Clock {
  /** Epoch milliseconds. */
  now: number
  /** Local hour at the hospital, 0 to 23. Only the time-of-day part of the score reads it. */
  hour: number
}

/** A hospital asking for red cells. */
export interface BloodRequest {
  /** The patient's group. */
  group: BloodGroup
  hospital: Point
  /** How far to search, in km. Must be above 0. */
  radiusKm: number
  /** Units of blood wanted: a whole number, at least 1. More than 5 raises the number of donors alerted per circle. */
  units: number
  urgency: Urgency
}

/** Why a request could not be run. The result then holds no donors, and nothing is thrown. */
export type RequestProblem = 'group' | 'hospital' | 'radius' | 'units' | 'response-rate'
