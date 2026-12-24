import { expect, it } from 'vitest'
import { FIRST, LAST, Path, between, inside, spotOf } from '../src/lib/path'
import { nearest } from '../src/lib/motion'

const DAY = 86_400_000
const T = Date.UTC(2026, 11, 24)

it('knows the sign and the degree of a longitude', () => {
  expect(spotOf('Sun', 0)).toMatchObject({ sign: 1, degreeInSign: 0 })
  expect(spotOf('Sun', 359.5)).toMatchObject({ sign: 12, degreeInSign: 29.5 })
  expect(spotOf('Sun', 361)).toMatchObject({ sign: 1, degreeInSign: 1, longitude: 1 })
  expect(spotOf('Sun', -1)).toMatchObject({ sign: 12, degreeInSign: 29 })
})

it('goes over 0° Aries the short way', () => {
  expect(between(359, 1, 0.5)).toBe(360)
  expect(between(1, 359, 0.5)).toBe(0)
  expect(nearest(725, 10)).toBe(730)
  expect(nearest(5, 350)).toBe(-10)
})

it('moves along the points of Go, and asks for each tile once', async () => {
  const asked: string[] = []
  let arrived = 0
  // Every body goes 12 degrees a day.
  const load = async (from: string, minutes: number, count: number) => {
    asked.push(`${from} ${minutes}`)
    return Array.from({ length: count }, (_, i) => Array(10).fill((((Date.parse(from) + i * minutes * 60_000) / DAY) * 12) % 360))
  }
  const path = new Path(load, () => arrived++)
  expect(path.at(T, 1)).toBeNull()
  await new Promise((done) => setTimeout(done))
  expect(arrived).toBe(2)
  for (const t of [T, T + 1234567, T + 9 * DAY]) {
    const [sun] = path.at(t, 1)!
    const wanted = ((t / DAY) * 12) % 360
    expect(Math.abs(nearest(sun.longitude, wanted) - sun.longitude)).toBeLessThan(1e-6)
  }
  expect(new Set(asked).size).toBe(asked.length)
  expect(path.at(T, 2)).not.toBeNull() // the finer tile helps out until the coarse one is here
})

it('asks again after a failure', async () => {
  let n = 0
  const path = new Path(async () => { n++; throw new Error('x') }, () => {})
  path.at(T, 0)
  await new Promise((done) => setTimeout(done))
  path.at(T, 0)
  expect(n).toBe(4)
})

it('stays inside the years of the program', () => {
  expect(inside(Date.UTC(1500, 0, 1))).toBe(FIRST)
  expect(inside(Date.UTC(3000, 0, 1))).toBe(LAST)
})
