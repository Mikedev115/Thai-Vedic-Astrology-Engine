import { describe, expect, it } from 'vitest'
import data from '../src/fixtures/data.json'
import { arabic, birthKey, blankForm, check, formOf, fromCE, oldNewYearHint, pick, placeText, sameForm, type Form } from '../src/lib/birth'
import type { BirthData } from '../src/lib/types'

const good = (): Form => formOf(data.people[0] as BirthData)
const errors = (change: Partial<Form>) => check({ ...good(), ...change }).errors

describe('birth form', () => {
  it('gives back every saved person unchanged', () => {
    for (const p of data.people as BirthData[]) expect(check(formOf(p))).toEqual({ errors: {}, birth: p })
  })

  it('starts with a birth that can be calculated', () => {
    expect(check(blankForm()).birth).toMatchObject({ id: 0, name: '', timezone: 'Asia/Bangkok' })
    expect(sameForm(blankForm(), blankForm())).toBe(true)
    expect(sameForm(blankForm(), { ...blankForm(), minute: 1 })).toBe(false)
  })

  it('understands Thai digits and guesses a CE year', () => {
    expect(arabic('๒๕๓๕')).toBe('2535')
    expect(check({ ...good(), lat: '๑๘.๗๙' }).birth).toMatchObject({ lat: 18.79 })
    expect(fromCE(1992)).toBe(2535)
    for (const year of [2535, 199, 2142 + 1]) expect(fromCE(year)).toBeNull()
  })

  it('leaves it to Go whether the clocks skipped a time', () => {
    const d = { ...good(), day: 8, month: 3, year: 2026, hour: 2, minute: 30, timezone: 'America/New_York' }
    expect(check(d).birth).toMatchObject({ year: 2026, hour: 2, minute: 30 })
  })

  it('has a key of everything that is calculated with, and of nothing else', () => {
    const b = data.people[0] as BirthData
    expect(birthKey({ ...b, id: 9, name: 'x', place: 'y' })).toBe(birthKey(b))
    const others = { year: 1991, month: 1, day: 1, hour: 1, minute: 1, lat: 1, lon: 1, timezone: 'Asia/Tokyo' }
    for (const [field, value] of Object.entries(others)) expect(birthKey({ ...b, [field]: value })).not.toBe(birthKey(b))
  })

  it('needs coordinates and a real timezone', () => {
    for (const lat of ['91', '', 'x']) expect(errors({ lat }).lat).toBeTruthy()
    for (const lon of ['181', '']) expect(errors({ lon }).lon).toBeTruthy()
    for (const timezone of ['', 'Local', 'Bangkok']) expect(errors({ timezone }).timezone).toBeTruthy()
  })

  it('takes everything of a picked place', () => {
    const d = good()
    pick(d, { name: 'เมืองขอนแก่น', province: 'ขอนแก่น', lat: 16.4, lon: 102.8, timezone: 'Asia/Bangkok' })
    expect(check(d).birth).toMatchObject({ place: 'เมืองขอนแก่น', lat: 16.4, lon: 102.8 })
    pick(d, { name: 'Nowhere', province: '', lat: 0, lon: 0, timezone: '' })
    expect(check(d).birth).toBeNull() // the timezone has to be chosen
  })

  it('always says the province of a place', () => {
    const at = (name: string, province: string) => placeText({ name, province, lat: 0, lon: 0, timezone: '' })
    expect(at('เฉลิมพระเกียรติ', 'สระบุรี')).toBe('เฉลิมพระเกียรติ สระบุรี')
    expect(at('บ้านตาก', 'ตาก')).toBe('บ้านตาก ตาก') // holds the word, but does not say the province
    expect(at('เมืองเชียงใหม่', 'เชียงใหม่')).toBe('เมืองเชียงใหม่')
    expect(at('พระนครศรีอยุธยา', 'พระนครศรีอยุธยา')).toBe('พระนครศรีอยุธยา')
    expect(at('London', '')).toBe('London')
  })

  it('warns about the old new year only where it matters', () => {
    expect(oldNewYearHint({ month: 2, year: 1937 })).toContain('2479')
    expect(oldNewYearHint({ month: 4, year: 1937 })).toBe('')
    expect(oldNewYearHint({ month: 2, year: 1941 })).toBe('')
  })
})
