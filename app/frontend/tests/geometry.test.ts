import { describe, expect, it } from 'vitest'
import data from '../src/fixtures/data.json'
import { bodiesIn, cellPath, decanateLord, decanateOf, decanatePoison, dialAngle, navamsaLord, polar, ringSpots, signAngle, signAt, spots, spread } from '../src/lib/geometry'
import type { ChartView, Placement, Transit } from '../src/lib/types'

const charts = Object.values(data.charts) as unknown as ChartView[]
const skies: Placement[][] = [
  ...charts.map((c) => c.chart.d1.placements),
  ...(Object.values(data.transits).flat() as unknown as Transit[]).map((t) => t.placements),
  // Every body in one sign, all on one degree.
  charts[0].chart.d1.placements.map((p) => ({ ...p, sign: 7, degreeInSign: 29.99, longitude: 209.99 })),
]

/** The sign a point of the dial lies in, by its angle. */
function signOf(x: number, y: number): number {
  const angle = (Math.atan2(500 - y, x - 500) * 180) / Math.PI
  return Math.floor((((angle - 75) % 360) + 360) % 360 / 30) + 1
}

describe('dial', () => {
  it('starts Aries on top and runs counterclockwise', () => {
    expect(polar(signAngle(1), 100)).toEqual([500, 400])
    expect(polar(signAngle(4), 100)).toEqual([400, 500])
    expect(polar(dialAngle(15), 100)).toEqual([500, 400])
  })

  it('keeps every badge and dot in the sign given by the data, in order and apart', () => {
    for (const sky of skies) {
      for (const [tierGap, r] of [[5.85, 474], [4.4, 474]]) {
        const badges = spread(sky, tierGap)
        expect(badges).toHaveLength(sky.length)
        for (const b of badges) {
          const p = sky.find((x) => x.body === b.body)!
          expect(b.sign).toBe(p.sign)
          expect(signOf(...polar(dialAngle(b.at), r))).toBe(p.sign)
          expect(signOf(...polar(dialAngle(b.longitude), 382))).toBe(p.sign)
        }
        for (const a of badges) {
          for (const b of badges) {
            if (a === b || a.tier !== b.tier) continue
            const apart = Math.abs(a.at - b.at)
            expect(Math.min(apart, 360 - apart)).toBeGreaterThanOrEqual(tierGap - 1e-6)
          }
        }
      }
    }
  })
})

describe('square wheel', () => {
  const wheels = [{ r: 176, h: 36, gap: 28 }, { r: 128, h: 27, gap: 19 }]

  it('finds room for up to eleven bodies in every sign, off the lines and apart', () => {
    for (const w of wheels) {
      for (let sign = 1; sign <= 12; sign++) {
        for (let n = 1; n <= 11; n++) {
          const found = spots(w, sign, n, w.gap)
          expect(found).toHaveLength(n)
          for (const s of found) expect(signAt(w, s.x, s.y, s.gap * 0.4), `sign ${sign}, ${n} bodies`).toBe(sign)
          for (let i = 0; i < n; i++) {
            for (let k = 0; k < i; k++) {
              expect(Math.hypot(found[i].x - found[k].x, found[i].y - found[k].y)).toBeGreaterThan(found[i].gap - 0.01)
            }
          }
        }
      }
    }
  })

  it('shades the cell that the numerals of a sign stand in', () => {
    const cross = { r: 128, h: 27 }
    for (let sign = 1; sign <= 12; sign++) {
      const corners = [...cellPath(cross, sign, 0).matchAll(/(-?[\d.]+) (-?[\d.]+)(?=[LAZ])/g)].map((m) => [Number(m[1]), -Number(m[2])])
      expect(corners).toHaveLength(sign % 3 === 1 ? 4 : 3)
      const middle = [0, 1].map((i) => corners.reduce((sum, c) => sum + c[i], 0) / corners.length)
      expect(signAt(cross, middle[0], middle[1], 1)).toBe(sign)
    }
  })

  it('shows the signs of the division itself, not those of D1', () => {
    for (const { chart } of charts) {
      for (const d of [chart.d1, chart.d3, chart.d9]) {
        const drawn = Array.from({ length: 12 }, (_, i) => bodiesIn(d.placements, i + 1)).flat()
        expect(drawn).toHaveLength(11)
        for (const s of ringSpots(d.placements)) {
          expect(signOf(...polar(s.angle, s.r))).toBe(d.placements.find((p) => p.body === s.body)!.sign)
        }
      }
      expect(chart.d1.placements.map((p) => p.sign)).not.toEqual(chart.d9.placements.map((p) => p.sign))
    }
  })
})

describe('ตรียางค์พิษ', () => {
  it('has one decanate in every sign', () => {
    for (let sign = 0; sign < 12; sign++) expect([0, 1, 2].filter((i) => decanatePoison(sign * 3 + i))).toHaveLength(1)
  })

  it('is what Go says of every planet and lagna', () => {
    const go = [
      ...charts.flatMap((c) => c.chart.d1.placements),
      ...(Object.values(data.transits).flat() as unknown as Transit[]).flatMap((t) => t.placements),
    ]
    expect(new Set(go.map((p) => p.poison)).size).toBe(4)
    for (const p of go) expect(p.poison, `${p.body} ${p.sign} ${p.degreeInSign}`).toBe(decanatePoison(decanateOf(p)) && `พิษ${decanatePoison(decanateOf(p))}`)
  })

  it('gives a position on a boundary to the next decanate, inside its sign', () => {
    expect([0, 9.999999, 10 - 1e-10, 10, 20, 29.999999, 30].map((degreeInSign) => decanateOf({ sign: 2, degreeInSign }))).toEqual([3, 3, 4, 4, 5, 5, 5])
  })
})

describe('ring lords', () => {
  it('follow the navamsas and the 1-5-9 rule', () => {
    expect([0, 1, 2, 3].map(navamsaLord)).toEqual(['Mars', 'Venus', 'Mercury', 'Moon'])
    expect([0, 1, 2].map(decanateLord)).toEqual(['Mars', 'Sun', 'Jupiter'])
    expect([27, 28, 29].map(decanateLord)).toEqual(['Saturn', 'Venus', 'Mercury'])
  })
})
