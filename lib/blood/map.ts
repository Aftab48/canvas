// `calculateDistance` is ported from Haemologix, https://github.com/Aftab48/Haemologix, commit
// 8a29de388513794cd9b0cc25e12dba7e2e678d00, lib/agents/donorAgent.ts lines 115 to 136.
// MIT, copyright 2025 Haemologix Private Limited. The licence is in LICENSE-haemologix.txt.
// The map itself is not ported. It is invented: a dense city, thinner suburbs around it and three outlying towns,
// placed so that each of production's circles (10, 35, 70 and 100 km) reaches something new from the city.
import type { Point } from './types'

/** Where people live on the invented map. The suburbs surround the city, so they have no centre of their own. */
export interface Place extends Point {
  id: 'city' | 'town-1' | 'town-2' | 'town-3'
}

/** The invented region, in km, with the top left corner at 0, 0. The towns are about 30, 55 and 89 km from the city. */
export const MAP: { widthKm: number; heightKm: number; places: readonly Place[] } = {
  widthKm: 140,
  heightKm: 100,
  places: [
    { id: 'city', x: 42, y: 56 },
    { id: 'town-1', x: 64, y: 36 },
    { id: 'town-2', x: 94, y: 74 },
    { id: 'town-3', x: 126, y: 26 },
  ],
}

/**
 * Where a reader can put the hospital in figures 1 and 7, in km from and to. The head of the pin stands above its place, so
 * these limits keep all of what a finger holds on the drawing of the smallest phone.
 */
export const HOSPITAL_RANGE = { x: [7, 133], y: [18, 98] } as const

const EARTH_RADIUS_KM = 6371
const KM_PER_DEGREE = (EARTH_RADIUS_KM * Math.PI) / 180

/** Great-circle distance in km between two places in degrees, rounded to one decimal as in production. */
export function calculateDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLng = ((lng2 - lng1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) * Math.sin(dLng / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return Math.round(EARTH_RADIUS_KM * c * 10) / 10
}

/** Puts the middle of the map at latitude 0, longitude 0, which is open sea, so no invented place is a real one. */
const toDegrees = ({ x, y }: Point) => ({
  lat: (MAP.heightKm / 2 - y) / KM_PER_DEGREE,
  lng: (x - MAP.widthKm / 2) / KM_PER_DEGREE,
})

/** Figures 1, 6 and 7. Kilometres between two map points by the production formula, to one decimal. */
export function distanceKm(from: Point, to: Point): number {
  const a = toDegrees(from)
  const b = toDegrees(to)
  return calculateDistance(a.lat, a.lng, b.lat, b.lng)
}
