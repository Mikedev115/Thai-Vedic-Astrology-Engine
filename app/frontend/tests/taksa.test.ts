import { expect, it } from 'vitest'
import data from '../src/fixtures/data.json'
import { ageSpan, taksaAt, yearPlaces } from '../src/lib/taksa'
import { degrees } from '../src/lib/text'
import { loadZone } from '../src/lib/time'
import type { ChartView, ZoneOffset } from '../src/lib/types'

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

const { chart } = (data.charts as unknown as Record<string, ChartView>)['1']
const at = async (moment: string) => {
  await loadZone(chart.birth.timezone, async (zone) => (data.zones as Record<string, ZoneOffset[]>)[zone])
  return taksaAt(chart.taksa!, chart.birth, Date.parse(moment))
}

it('changes the places on the birthday, at the minute of the birth', async () => {
  const [before, after] = [(await at('2027-07-25T01:19:00Z'))!, (await at('2027-07-25T01:20:00Z'))!]
  expect([before.age, after.age]).toEqual([35, 36])
  expect([before.moving.get('Mercury'), after.moving.get('Jupiter')]).toEqual(['บริวาร', 'บริวาร']) // 36 is a centre year
  expect(after.natal).toEqual(before.natal)
  expect(after.natal.get('Saturn')).toBe('บริวาร')
  expect([after.natal.size, after.moving.size]).toEqual([8, 8])
  expect(after.natal.has('Ketu') || after.natal.has('Uranus')).toBe(false)
})

it('has nothing before the birth or after the last age', async () => {
  expect(await at('1992-07-25T01:19:00Z')).toBeNull()
  const first = (await at('1992-07-25T01:20:00Z'))!
  expect(first.age).toBe(1)
  expect(first.moving).toEqual(first.natal)
  expect((await at('2112-07-25T01:19:00Z'))?.age).toBe(120)
  expect(await at('2112-07-25T01:20:00Z')).toBeNull()
})

it('names the days of a running age', () => {
  expect(ageSpan(chart.birth, 35)).toBe('25 ก.ค. 2569 ถึง 24 ก.ค. 2570')
  expect(ageSpan({ ...chart.birth, year: 2000, month: 2, day: 29 }, 2)).toBe('1 มี.ค. 2544 ถึง 28 ก.พ. 2545')
})
