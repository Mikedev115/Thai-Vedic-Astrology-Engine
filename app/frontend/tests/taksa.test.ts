import { expect, it } from 'vitest'
import data from '../src/fixtures/data.json'
import { yearPlaces } from '../src/lib/taksa'
import { degrees } from '../src/lib/text'
import type { ChartView } from '../src/lib/types'

const charts = Object.values(data.charts) as unknown as ChartView[]

it('starts the table of a year at the planet of that year', () => {
  for (const { chart } of charts) {
    const t = chart.taksa!
    expect(yearPlaces(t, t.ages[0])).toEqual(t.places) // age 1 is the birth planet
    for (const age of t.ages) {
      const year = yearPlaces(t, age)
      expect(year[0]).toMatchObject({ name: 'บริวาร', body: age.body })
      expect(new Set(year.map((p) => p.body)).size).toBe(8)
      // กาลกิณีจร is the planet just before the planet of the year.
      const i = t.places.findIndex((p) => p.body === age.body)
      expect(year[7].body).toBe(t.places[(i + 7) % 8].body)
    }
  }
})

it('writes degrees as the Go rows do', () => {
  for (const v of charts) {
    v.rows.forEach((row, i) => expect(degrees(v.chart.d1.placements[i].degreeInSign)).toBe(row.degree))
  }
  expect(degrees(29.99999)).toBe('29°59′')
})
