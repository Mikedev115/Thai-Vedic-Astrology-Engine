// The only place that turns UTC moments into clock readings and back.
// JSON holds UTC; the screen shows the birth timezone, in Thai, in Buddhist years.
// The offsets come from Go, so that the screen, the charts and the files agree:
// the browser has a timezone database of its own, which can be older or newer.
import type { BirthData, ZoneOffset } from './types'

/** A reading of a wall clock. The year is CE. */
export interface Clock {
  year: number
  month: number // 1-12
  day: number
  hour: number
  minute: number
}

export const BANGKOK = 'Asia/Bangkok'
export const MIN_YEAR = 1600
export const MAX_YEAR = 2400

export const MONTHS = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม',
]
export const MONTHS_SHORT = [
  'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.',
]
const WEEKDAYS = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์']

const DAY = 86_400_000

export const buddhist = (year: number) => year + 543
export const pad2 = (n: number) => String(n).padStart(2, '0')

/** Whether the browser knows the name. Only for the form; Go has the last word. */
export function isZone(zone: string): boolean {
  if (!zone.trim() || zone === 'Local') return false
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone })
    return true
  } catch {
    return false
  }
}

/** The offsets of one timezone in time order, never empty. */
export type Zone = readonly ZoneOffset[]

const zones = new Map<string, Zone>()
const loading = new Map<string, Promise<void>>()

/** Loads a timezone once. Nothing can be shown in a timezone before that. */
export function loadZone(zone: string, load: (zone: string) => Promise<ZoneOffset[]>): Promise<void> {
  if (zones.has(zone)) return Promise.resolve()
  let job = loading.get(zone)
  if (!job) {
    job = load(zone).then((offsets) => {
      if (!offsets?.length) throw new Error(`no offsets for ${zone}`)
      zones.set(zone, offsets)
    }).finally(() => loading.delete(zone)) // a failure is not kept, so a retry can work
    loading.set(zone, job)
  }
  return job
}

function zoneOf(zone: string | Zone): Zone {
  if (typeof zone !== 'string') return zone
  const offsets = zones.get(zone)
  if (!offsets) throw new Error(`timezone ${zone} is not loaded`)
  return offsets
}

const asUTC = (c: Clock) => Date.UTC(c.year, c.month - 1, c.day, c.hour, c.minute)

/** Local time minus UTC in seconds; old local mean times are not whole minutes. */
export function offsetAt(utc: string | number | Date, zone: string | Zone): number {
  const offsets = zoneOf(zone)
  const seconds = Math.floor(new Date(utc).getTime() / 1000)
  let [low, high] = [0, offsets.length - 1] // the last one that has begun, or the first
  while (low < high) {
    const middle = Math.ceil((low + high) / 2)
    if (offsets[middle].from <= seconds) low = middle
    else high = middle - 1
  }
  return offsets[low].seconds
}

/** What the clock on the wall shows at a UTC moment. */
export function clockAt(utc: string | number | Date, zone: string | Zone): Clock {
  const d = new Date(new Date(utc).getTime() + offsetAt(utc, zone) * 1000)
  return {
    year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(),
    hour: d.getUTCHours(), minute: d.getUTCMinutes(),
  }
}

export const sameClock = (a: Clock, b: Clock) =>
  a.year === b.year && a.month === b.month && a.day === b.day && a.hour === b.hour && a.minute === b.minute

export function daysIn(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

export function isClock(c: Clock): boolean {
  return Object.values(c).every(Number.isInteger) &&
    c.year >= MIN_YEAR && c.year <= MAX_YEAR && c.month >= 1 && c.month <= 12 &&
    c.day >= 1 && c.day <= daysIn(c.year, c.month) &&
    c.hour >= 0 && c.hour <= 23 && c.minute >= 0 && c.minute <= 59
}

/**
 * The UTC moments of a clock reading, earliest first: two when the clocks went
 * back over it, none when they jumped over it. Same rule as engine.Moment in Go.
 */
export function momentsOf(c: Clock, zone: string | Zone): number[] {
  const naive = asUTC(c)
  const found = [-DAY, DAY].map((near) => naive - offsetAt(naive + near, zone) * 1000)
    .filter((t) => sameClock(clockAt(t, zone), c))
  return [...new Set(found)].sort((x, y) => x - y)
}

/** The first moment of a clock reading, as Go takes it, or null. */
export function momentOf(c: Clock, zone: string | Zone): Date | null {
  const [first] = momentsOf(c, zone)
  return first === undefined ? null : new Date(first)
}

/** Like momentOf, but a skipped reading moves on to the time after the jump. */
export function momentNear(c: Clock, zone: string | Zone): Date {
  return momentOf(c, zone) ?? new Date(asUTC(c) - offsetAt(asUTC(c) - DAY, zone) * 1000)
}

/** The first moment of a day; in a few places the clocks jump over midnight. */
export const dayStart = (c: Clock, zone: string) => momentNear({ ...c, hour: 0, minute: 0 }, zone)

/** The last minute of a day, also when the clocks repeat its last hour. */
export function dayEnd(c: Clock, zone: string): Date {
  const last = { ...c, hour: 23, minute: 59 }
  return new Date(momentsOf(last, zone).at(-1) ?? momentNear(last, zone))
}

export type Unit = 'day' | 'month' | 'year'

/** Moves along the calendar and keeps the time of day. 31 January + 1 month is the last day of February. */
export function step(c: Clock, unit: Unit, by: number): Clock {
  if (unit === 'day') {
    const d = new Date(Date.UTC(c.year, c.month - 1, c.day + by))
    return { ...c, year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() }
  }
  const months = c.year * 12 + c.month - 1 + by * (unit === 'year' ? 12 : 1)
  const year = Math.floor(months / 12)
  const month = (months % 12) + 1
  return { ...c, year, month, day: Math.min(c.day, daysIn(year, month)) }
}

export const time = (c: Clock) => `${pad2(c.hour)}:${pad2(c.minute)} น.`
export const weekday = (c: Clock) => WEEKDAYS[new Date(asUTC(c)).getUTCDay()]
/** เสาร์ 25 กรกฎาคม 2535 */
export const longDate = (c: Clock) => `${weekday(c)} ${c.day} ${MONTHS[c.month - 1]} ${buddhist(c.year)}`
/** 25 ก.ค. 2535 */
export const shortDate = (c: Clock) => `${c.day} ${MONTHS_SHORT[c.month - 1]} ${buddhist(c.year)}`

/** UTC+07:00 */
export function offsetText(utc: string | number | Date, zone: string): string {
  const minutes = Math.trunc(offsetAt(utc, zone) / 60)
  const m = Math.abs(minutes)
  return `UTC${minutes < 0 ? '−' : '+'}${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`
}

export const birthClock = (b: BirthData): Clock =>
  ({ year: b.year, month: b.month, day: b.day, hour: b.hour, minute: b.minute })

/** เสาร์ 25 กรกฎาคม 2535 เวลา 08:20 น. */
export const birthLine = (b: BirthData) => `${longDate(birthClock(b))} เวลา ${time(birthClock(b))}`

/** Completed years of life at a moment, both read in one timezone. */
export function fullYears(birth: Clock, now: Clock): number {
  const passed = now.month > birth.month || (now.month === birth.month &&
    (now.day > birth.day || (now.day === birth.day && now.hour * 60 + now.minute >= birth.hour * 60 + birth.minute)))
  return Math.max(0, now.year - birth.year - (passed ? 0 : 1))
}

/** The birthday in a later year; 29 February falls on 1 March in a common year, as in the exports. */
export function birthdayAfter(birth: Clock, years: number): Clock {
  const d = new Date(Date.UTC(birth.year + years, birth.month - 1, birth.day))
  return { ...birth, year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() }
}
