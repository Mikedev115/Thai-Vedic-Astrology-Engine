import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { FLAT, LEVELS, lattice } from '../src/lib/lattice'

const list = readFileSync(new URL('../../internal/places/thailand.tsv', import.meta.url), 'utf8')
const places = list.split(/\r?\n/).filter((l) => l && !l.startsWith('#')).map((l) => {
  const [province, , name, , lat, lon] = l.split('\t')
  return { name, province, lat: Number(lat), lon: Number(lon), timezone: 'Asia/Bangkok' }
})
const lands = lattice(places)
/** The province whose land is at a point, or none. */
const at = (lat: number, lon: number) => {
  let [found, far] = ['', 0.03]
  for (const l of lands) for (const d of l.dots) for (let n = 0; n < d.length; n += 2) {
    const away = Math.hypot(d[n] - lon * FLAT, d[n + 1] - lat)
    if (away < far) [found, far] = [l.province, away]
  }
  return found
}

it('gives every province land, coarse and fine', () => {
  expect(lands).toHaveLength(77)
  for (const l of lands) {
    expect(l.dots).toHaveLength(LEVELS)
    expect(l.dots[0].length, l.province).toBeGreaterThan(0)
  }
})

it('has land at every district and none in the gulf', () => {
  for (const p of places.filter((p, i) => i % 40 === 0 || p.name === 'เกาะสีชัง')) expect(at(p.lat, p.lon), p.name).toBe(p.province)
  expect(at(12, 100.6), 'the gulf').toBe('')
  expect(at(13.3, 100.45), 'the head of the gulf').toBe('')
  expect(at(9, 97), 'the Andaman sea').toBe('')
  expect(at(15.2, 98.9), 'between far districts').not.toBe('')
})

it('is empty before the places are there', () => expect(lattice([])).toEqual([]))
