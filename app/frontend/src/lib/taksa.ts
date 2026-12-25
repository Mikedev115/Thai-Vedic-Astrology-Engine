import { birthClock, birthdayAfter, clockAt, fullYears, momentNear, shortDate, step } from './time'
import type { BirthData, Body, Taksa, TaksaAge, TaksaPlace } from './types'

export const KALAKINI = 'กาลกิณี'
export const BORIWAN = 'บริวาร'

/** The table read row by row; the centre cell has no planet. */
export const TAKSA_GRID: (Body | null)[] = [
  'Sun', 'Moon', 'Mars', 'Venus', null, 'Mercury', 'Rahu', 'Jupiter', 'Saturn',
]

/**
 * The table of one year (ทักษาจร). The natal places already list the planets in
 * table order, so the year's table is the same circle started at the planet of
 * the year. Same rule as taksa.Places in Go.
 */
export function yearPlaces(t: Taksa, age: TaksaAge): TaksaPlace[] {
  const start = t.places.findIndex((p) => p.body === age.body)
  if (start < 0) return []
  return t.places.map((natal, i) => {
    const ruler = t.places[(start + i) % t.places.length]
    return { ...natal, body: ruler.body, letters: ruler.letters }
  })
}

/** The days of a running age: from one birthday to the day before the next. */
export function ageSpan(birth: BirthData, age: number): string {
  const born = birthClock(birth)
  return `${shortDate(birthdayAfter(born, age - 1))} ถึง ${shortDate(step(birthdayAfter(born, age), 'day', -1))}`
}

/** The Taksa of one moment of a life: the natal place of each planet of the table, and the one it has that year. */
export interface TaksaMoment { age: number; natal: Map<Body, string>; moving: Map<Body, string> }

/** The Taksa at a UTC moment, or null before the birth and after the last age of the table. */
export function taksaAt(t: Taksa, birth: BirthData, at: number): TaksaMoment | null {
  const born = birthClock(birth)
  if (at < momentNear(born, birth.timezone).getTime()) return null
  const age = t.ages.find((a) => a.age === fullYears(born, clockAt(at, birth.timezone)) + 1)
  if (!age) return null
  const places = (list: TaksaPlace[]) => new Map(list.map((p) => [p.body, p.name]))
  return { age: age.age, natal: places(t.places), moving: places(yearPlaces(t, age)) }
}
