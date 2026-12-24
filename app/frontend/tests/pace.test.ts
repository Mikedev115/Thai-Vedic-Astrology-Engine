import { describe, expect, it, vi } from 'vitest'
import { AXIS, PERIOD, WORLDS, aroundSun, orbit, speed, type World } from '../src/lib/space/astro'
import { Almanac, Way, paceOf, type Pace } from '../src/lib/space/pace'

const DAY = 86_400_000

describe('the pace of the planets', () => {
  it('has the limits of MyHora for each planet', () => {
    for (const [w, slow, fast] of [['Mercury', 0.9, 1.7], ['Venus', 0.6, 1.25], ['Mars', 0.27, 0.68], ['Jupiter', 0.05, 0.2], ['Saturn', 0.025, 0.1]] as const) {
      const paces = [-0.001, 0, slow - 0.001, slow, fast - 0.001, fast].map((v) => paceOf(w, v))
      expect(paces, w).toEqual(['back', 'slow', 'slow', 'usual', 'usual', 'fast'])
    }
    expect([-0.01, 0.001, 0.06].map((v) => paceOf('Uranus', v))).toEqual(['back', 'usual', 'usual'])
  })

  it('agrees with the Lahiri calendar of MyHora', () => {
    // https://myhora.com/calendar/astro-lahiri-info.aspx?year=2569, a day before each change and on it, at noon in Bangkok
    const rows: [World, string, Pace, Pace][] = [
      ['Mercury', '2026-02-20', 'usual', 'slow'], ['Mercury', '2026-02-26', 'slow', 'back'], ['Mercury', '2026-04-25', 'usual', 'fast'], ['Venus', '2026-09-13', 'usual', 'slow'],
      ['Venus', '2026-10-03', 'slow', 'back'], ['Venus', '2026-02-20', 'fast', 'usual'], ['Mars', '2026-12-15', 'usual', 'slow'], ['Mars', '2026-07-28', 'fast', 'usual'],
      ['Jupiter', '2026-03-11', 'back', 'slow'], ['Jupiter', '2026-06-11', 'usual', 'fast'], ['Jupiter', '2026-12-13', 'slow', 'back'], ['Saturn', '2026-07-12', 'usual', 'slow'],
      ['Saturn', '2026-07-27', 'slow', 'back'], ['Saturn', '2026-05-17', 'fast', 'usual'], ['Uranus', '2026-09-11', 'usual', 'back'],
    ]
    for (const [w, date, before, after] of rows) {
      const at = (d: number) => paceOf(w, speed(w, Date.parse(`${date}T05:00:00Z`) + d * DAY))
      expect([at(-2), at(2)], `${w} ${date}`).toEqual([before, after])
    }
  })

  it('reads the days of Suriyayat from Go', async () => {
    const asked: string[] = []
    let arrived = 0
    const almanac = new Almanac(() => arrived++, {
      SkyPath: async (_, __, count) => Array.from({ length: count }, (_, i) => Array(10).fill(i / 10)),
      SkyPaces: async (from, count) => { asked.push(from); return Array.from({ length: count }, (_, i) => Array(10).fill(i < 300 ? 'usual' : 'slow')) },
    })
    const start = Math.floor(Date.UTC(2026, 0, 1) / DAY / 400) * 400 * DAY
    expect(almanac.at('Mars', start)).toBeNull()
    almanac.want(start + 100 * DAY, 20)
    almanac.want(start + 101 * DAY, 20)
    await vi.waitFor(() => expect(arrived).toBe(1))
    expect(asked, 'once').toEqual([new Date(start).toISOString()])
    expect(almanac.at('Mars', start + 100.4 * DAY)).toEqual({ lon: 10, pace: 'usual' })
    expect(almanac.next('Mars', start + 100 * DAY)).toEqual({ pace: 'slow', days: 200 })
    expect(almanac.next('Mars', start + 350 * DAY), 'not known yet').toBeNull()
  })

  it('slows down before it turns back and after', () => {
    for (const w of WORLDS.filter((w) => w !== 'Uranus')) {
      const paces = new Way(w).about(Date.UTC(2026, 11, 24), 500).map((p) => p.pace)
      const turns = paces.filter((p, i) => i && p !== paces[i - 1] && [p, paces[i - 1]].includes('back') && ![p, paces[i - 1]].includes('slow'))
      expect(turns, w).toEqual([])
    }
  })

  it('knows what comes next', () => {
    const way = new Way('Mercury')
    const next = way.next(Date.UTC(2024, 2, 30))! // it stood still on 1 April 2024
    expect(next.pace).toBe('back')
    expect(next.days).toBeLessThanOrEqual(4)
    expect(way.next(Date.UTC(2024, 3, 10))!.pace).toBe('slow')
  })

  it('has the laws of Kepler', () => {
    const now = Date.UTC(2026, 11, 24)
    for (const w of ['Earth', ...WORLDS] as const) {
      expect(PERIOD(w) / 365.25, w).toBeCloseTo(AXIS(w) ** 1.5, w === 'Uranus' ? 0 : 1)
      // Always forward about the Sun, and back after one turn.
      const [a, b, c] = [0, 1, PERIOD(w)].map((d) => aroundSun(w, now + d * DAY))
      expect((b.lon - a.lon + 360) % 360, w).toBeLessThan(10)
      expect(Math.abs(((c.lon - a.lon + 540) % 360) - 180), w).toBeLessThan(0.5)
      expect(Math.min(...orbit(w, now, 720).map((p) => Math.abs(((p.lon - a.lon + 540) % 360) - 180) + Math.abs(p.lat - a.lat))), w).toBeLessThan(0.5)
    }
  })
})
