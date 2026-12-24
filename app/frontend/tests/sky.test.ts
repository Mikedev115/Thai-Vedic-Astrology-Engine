import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { clockAt, loadZone, type Clock } from '../src/lib/time'
import type { BirthData, Transit } from '../src/lib/types'

// The one time of the transit screen. Whatever moves it, the date on the button,
// the date on the wheels and the reading have to end on the same moment.
const asked: string[] = []
const broken: string[] = []
vi.mock('../src/lib/api', () => ({
  messageOf: String, CANCELLED: '', EXPORT_CANCELLED: '',
  api: {
    SkyAt: async (at: string) => { asked.push(at); return { moment: at, lagnaSign: 0, placements: [], aspects: [] } as unknown as Transit },
    TransitAt: async (_: unknown, at: string) => ({ moment: at, lagnaSign: 1, placements: [], aspects: [] }) as unknown as Transit,
    SkyPath: async (_: string, __: number, count: number) => Array.from({ length: count }, () => Array(10).fill(0)),
    SkyEvents: async (from: string) => { if (broken.includes(from.slice(0, 4))) throw 'ไม่สำเร็จ'; return [] },
  },
}))
const { Sky } = await import('../src/lib/sky.svelte')

const NOW = Date.UTC(2026, 11, 24, 6, 17, 30)
const BKK = 'Asia/Bangkok', OLD = 'America/New_York'
let sky: InstanceType<typeof Sky>
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms)
const shown = () => clockAt(sky.t, sky.zone)

beforeEach(async () => {
  vi.useFakeTimers({ now: NOW, toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance'] })
  vi.stubGlobal('requestAnimationFrame', (draw: (now: number) => void) => setTimeout(() => draw(performance.now()), 16))
  vi.stubGlobal('cancelAnimationFrame', clearTimeout)
  await loadZone(BKK, async () => [{ from: 0, seconds: 25_200 }] as never)
  // Local mean time, then a summer that begins on 8 March 2026.
  await loadZone(OLD, async () => [{ from: -1e11, seconds: -17_762 }, { from: -2_717_650_800, seconds: -18_000 }, { from: 1_772_953_200, seconds: -14_400 }, { from: 1_793_512_800, seconds: -18_000 }] as never)
  asked.length = 0
  sky = new Sky()
  await pass(0)
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

const january: Clock = { year: 2027, month: 1, day: 5, hour: 11, minute: 9 }

it('has the chosen date at once, and the drawn moment, the reading and the date meet there', async () => {
  sky.pick(january)
  expect(sky.clock).toEqual(january)
  expect(sky.settled).toBe(false)
  await pass(50)
  expect(sky.t, 'the wheels may turn on').toBe(Date.UTC(2026, 11, 24, 6, 17))
  await pass(400)
  expect(sky.t).not.toBe(sky.goal)
  expect(sky.clock).toEqual(january)
  await pass(2000)
  expect([sky.t, sky.goal, Date.parse(sky.reading.value!.moment)]).toEqual(Array(3).fill(Date.UTC(2027, 0, 5, 4, 9)))
  expect([sky.settled, asked.at(-1)]).toEqual([true, '2027-01-05T04:09:00.000Z'])
})

it('keeps the rest of the date when one wheel is turned on the way', async () => {
  sky.step(1)
  await pass(150) // half-way, at some other time of day
  expect(shown()).not.toEqual(sky.clock)
  sky.pick({ ...sky.clock, day: 5 })
  await pass(2000)
  expect(shown()).toEqual({ year: 2027, month: 1, day: 5, hour: 13, minute: 17 })
})

it('has the date follow what plays or is dragged', async () => {
  sky.play()
  await pass(500)
  expect(sky.goal).toBe(sky.t)
  sky.play(false)
  sky.hold()
  sky.drag(3 * 86_400_000)
  expect(sky.goal).toBe(sky.t)
  sky.release(1e9)
  await pass(4000)
  expect([sky.goal, sky.settled, sky.t % 60_000]).toEqual([sky.t, true, 0])
})

it('forgets a picked date when now is pressed right after it', async () => {
  sky.pick(january)
  await pass(30)
  sky.now()
  await pass(3000)
  expect([sky.live, sky.t]).toEqual([true, Math.floor(Date.now() / 60_000) * 60_000])
})

it('stays at the minute that was picked in old local time', async () => {
  sky.follow({ timezone: OLD } as BirthData)
  const old: Clock = { year: 1850, month: 6, day: 1, hour: 10, minute: 0 }
  sky.pick(old)
  await pass(3000)
  expect([shown(), sky.clock]).toEqual([old, old])
  for (let i = 0; i < 3; i++) { sky.step(1); await pass(2000) }
  expect(shown()).toEqual({ ...old, month: 9 })
})

it('tells the date it really goes to when the picked one does not exist or is out of reach', async () => {
  sky.pick({ year: 2400, month: 12, day: 31, hour: 12, minute: 0 })
  expect(sky.clock.day).toBe(30)
  sky.follow({ timezone: OLD } as BirthData)
  sky.pick({ year: 2026, month: 3, day: 8, hour: 2, minute: 30 })
  expect(sky.clock.hour).toBe(3)
  await pass(3000)
  expect(shown()).toEqual(sky.clock)
})

it('tells of a year that is missing until it is there, also when another one arrives', async () => {
  const [from, to] = [Date.UTC(2026, 5, 1), Date.UTC(2027, 5, 1)]
  broken.push('2026')
  sky.events(from, to)
  await pass(0)
  expect([sky.eventsError, sky.knows(from, to)]).toEqual(['ไม่สำเร็จ', false])
  broken.length = 0
  sky.retryEvents()
  sky.events(from, to)
  await pass(0)
  expect([sky.eventsError, sky.knows(from, to)]).toEqual(['', true])
})
