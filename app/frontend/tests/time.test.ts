import { beforeAll, describe, expect, it } from 'vitest'
import data from '../src/fixtures/data.json'
import {
  birthClock, birthLine, birthdayAfter, clockAt, dayEnd, dayStart, fullYears, loadZone, longDate, momentNear, momentOf, momentsOf,
  offsetAt, offsetText, pad2, shortDate, step, time,
} from '../src/lib/time'
import type { BirthData, ZoneOffset } from '../src/lib/types'

const flat = (c: ReturnType<typeof clockAt>) =>
  `${c.year}-${pad2(c.month)}-${pad2(c.day)} ${pad2(c.hour)}:${pad2(c.minute)}`

const zones = data.zones as Record<string, ZoneOffset[]>
beforeAll(() => Promise.all(Object.keys(zones).map((z) => loadZone(z, async () => zones[z]))))

describe('clock readings', () => {
  it('agree with Go in every zone and century', () => {
    for (const { Zone, UTC, Local } of data.clocks) expect(`${Zone} ${flat(clockAt(UTC, Zone))}`).toBe(`${Zone} ${Local}`)
  })

  it('give the same moment as Go for every fixture birth', () => {
    for (const p of data.people as BirthData[]) {
      const moment = momentOf(birthClock(p), p.timezone)!
      expect(moment.toISOString().replace('.000', '')).toBe((data.charts as Record<string, { chart: { moment: string } }>)[p.id].chart.moment)
      expect(clockAt(moment, p.timezone)).toEqual(birthClock(p))
    }
  })

  it('never move a date by the timezone of the computer', () => {
    const midnight = { year: 2027, month: 1, day: 1, hour: 0, minute: 0 }
    const utc = momentOf(midnight, 'Asia/Bangkok')!
    expect(utc.toISOString()).toBe('2026-12-31T17:00:00.000Z')
    expect(longDate(clockAt(utc, 'Asia/Bangkok'))).toBe('ศุกร์ 1 มกราคม 2570')
    const noon = momentOf({ ...midnight, hour: 12 }, 'Asia/Bangkok')!
    expect(time(clockAt(noon, 'Asia/Bangkok'))).toBe('12:00 น.')
  })

  it('refuse a time the clocks jumped over and take the first of a repeated one, like Go', () => {
    for (const { Zone, Local, UTC } of data.walls) {
      const [year, month, day, hour, minute] = Local.split(/\D/).map(Number)
      const found = momentOf({ year, month, day, hour, minute }, Zone)?.toISOString().replace('.000', '') ?? null
      expect(`${Zone} ${Local} ${found}`).toBe(`${Zone} ${Local} ${UTC}`)
    }
    const gap = { year: 2026, month: 3, day: 8, hour: 2, minute: 30 }
    expect(momentsOf(gap, 'America/New_York')).toEqual([])
    expect(flat(clockAt(momentNear(gap, 'America/New_York'), 'America/New_York'))).toBe('2026-03-08 03:30')
    const twice = { year: 2026, month: 11, day: 1, hour: 1, minute: 30 }
    expect(momentsOf(twice, 'America/New_York').map((t) => new Date(t).toISOString()))
      .toEqual(['2026-11-01T05:30:00.000Z', '2026-11-01T06:30:00.000Z'])
  })

  it('use the offsets of Go, also where the browser has others', () => {
    // Bangkok left its mean time on 1 April 1920; 00:00 to 00:17 never were.
    expect(offsetAt('1920-03-31T17:17:55Z', 'Asia/Bangkok')).toBe(6 * 3600 + 42 * 60 + 4)
    expect(offsetAt('1920-03-31T17:17:56Z', 'Asia/Bangkok')).toBe(7 * 3600)
    expect(flat(clockAt('1920-03-31T17:17:55Z', 'Asia/Bangkok'))).toBe('1920-03-31 23:59')
    expect(flat(clockAt('1920-03-31T17:17:56Z', 'Asia/Bangkok'))).toBe('1920-04-01 00:17')
    // New York, either side of both changes of 2026.
    expect(['2026-03-08T06:59:59Z', '2026-03-08T07:00:00Z', '2026-11-01T05:59:59Z', '2026-11-01T06:00:00Z']
      .map((t) => flat(clockAt(t, 'America/New_York')).slice(11))).toEqual(['01:59', '03:00', '01:59', '01:00'])
    // Newer rules in one database than in the other.
    for (const zone of ['America/Winnipeg', 'Europe/Stockholm']) {
      for (const c of data.clocks.filter((x) => x.Zone === zone)) expect(flat(clockAt(c.UTC, zone))).toBe(c.Local)
    }
    expect(flat(clockAt('2027-01-15T18:00:00Z', 'America/Winnipeg'))).toBe('2027-01-15 12:00')
    expect(momentOf({ year: 1940, month: 4, day: 1, hour: 2, minute: 30 }, 'Europe/Stockholm')!.toISOString()).toBe('1940-04-01T01:30:00.000Z')
  })

  it('keep the year at its ends', () => {
    expect(flat(clockAt('2026-12-31T16:59:59Z', 'Asia/Bangkok'))).toBe('2026-12-31 23:59')
    expect(flat(clockAt('2026-12-31T17:00:00Z', 'Asia/Bangkok'))).toBe('2027-01-01 00:00')
    expect(flat(clockAt('2027-01-01T04:59:59Z', 'America/New_York'))).toBe('2026-12-31 23:59')
    expect(flat(clockAt('2027-01-01T05:00:00Z', 'America/New_York'))).toBe('2027-01-01 00:00')
  })

  it('cover whole days where midnight is skipped or repeated', () => {
    const iso = (d: Date) => d.toISOString().slice(0, 16)
    const day = (month: number, d: number) => ({ year: 2026, month, day: d, hour: 9, minute: 9 })
    expect(iso(dayStart(day(3, 8), 'America/Havana'))).toBe('2026-03-08T05:00') // 00:00 does not exist, the day starts at 01:00
    expect(iso(dayEnd(day(3, 7), 'America/Havana'))).toBe('2026-03-08T04:59')
    const repeated = [{ from: 0, seconds: -10800 }, { from: Date.UTC(2026, 2, 22, 3) / 1000, seconds: -14400 }]
    return loadZone('Test/Repeated', async () => repeated).then(() => { // at midnight back to 23:00
      expect(iso(dayEnd(day(3, 21), 'Test/Repeated'))).toBe('2026-03-22T03:59')
    })
  })

  it('load a timezone once, and again after a failure', async () => {
    let calls = 0
    const load = async () => { if (++calls === 1) throw new Error('ไม่ได้'); return [{ from: 0, seconds: 3600 }] }
    expect(() => clockAt(0, 'Test/Later')).toThrow('not loaded')
    await expect(loadZone('Test/Later', load)).rejects.toThrow('ไม่ได้')
    await Promise.all([loadZone('Test/Later', load), loadZone('Test/Later', load)])
    await loadZone('Test/Later', load)
    expect(calls).toBe(2)
    expect(clockAt(0, 'Test/Later').hour).toBe(1)
  })

  it('show offsets, also old ones', () => {
    expect(offsetText('2026-01-01T00:00:00Z', 'Asia/Bangkok')).toBe('UTC+07:00')
    expect(offsetText('1915-01-01T00:00:00Z', 'Asia/Bangkok')).toBe('UTC+06:42')
    expect(offsetText('1970-06-15T00:00:00Z', 'Europe/London')).toBe('UTC+01:00')
    expect(offsetText('1988-12-31T00:00:00Z', 'America/New_York')).toBe('UTC−05:00')
  })
})

describe('steps', () => {
  const c = { year: 2027, month: 1, day: 31, hour: 13, minute: 5 }
  it('keep the time and stay inside the month', () => {
    expect(step(c, 'day', 1)).toEqual({ ...c, month: 2, day: 1 })
    expect(step(c, 'month', 1)).toEqual({ ...c, month: 2, day: 28 })
    expect(step(c, 'month', -1)).toEqual({ ...c, year: 2026, month: 12 })
    expect(step({ ...c, year: 2028, month: 2, day: 29 }, 'year', 1)).toEqual({ ...c, year: 2029, month: 2, day: 28 })
  })
})

describe('text', () => {
  it('is Thai with Buddhist years', () => {
    const b = data.people[0] as BirthData
    expect(birthLine(b)).toBe('เสาร์ 25 กรกฎาคม 2535 เวลา 08:20 น.')
    expect(shortDate(birthClock(b))).toBe('25 ก.ค. 2535')
  })
  it('counts completed years', () => {
    const born = { year: 1992, month: 2, day: 29, hour: 8, minute: 20 }
    expect(fullYears(born, { year: 2026, month: 2, day: 28, hour: 23, minute: 0 })).toBe(33)
    expect(fullYears(born, { year: 2026, month: 3, day: 1, hour: 8, minute: 20 })).toBe(34)
    expect(birthdayAfter(born, 34)).toMatchObject({ year: 2026, month: 3, day: 1 })
  })
})
