import type { Body, Taksa, TaksaAge, TaksaPlace } from './types'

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
