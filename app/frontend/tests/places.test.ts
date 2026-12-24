import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { isZone } from '../src/lib/time'
import { ABROAD, REGIONS } from '../src/lib/places'

it('puts every province of the Go list into one region', () => {
  const list = readFileSync(new URL('../../internal/places/thailand.tsv', import.meta.url), 'utf8')
  const provinces = new Set(list.split(/\r?\n/).filter((l) => l && !l.startsWith('#')).map((l) => l.split('\t')[0]))
  const placed = Object.values(REGIONS).flat()
  expect(placed).toHaveLength(77)
  expect(new Set(placed)).toEqual(provinces)
})

it('has cities abroad on the globe and in real timezones', () => {
  for (const c of ABROAD) {
    expect(isZone(c.timezone), c.name).toBe(true)
    expect(Math.abs(c.lat) <= 90 && Math.abs(c.lon) <= 180, c.name).toBe(true)
  }
})
