import { describe, expect, it } from 'vitest'
import data from '../src/fixtures/data.json'
import { birthKey, ceSuggestion, check, draftOf, emptyDraft, oldNewYearHint, pick, placeText, renamePlace, type Draft } from '../src/lib/birth'
import type { BirthData } from '../src/lib/types'

const good = (): Draft => draftOf(data.people[0] as BirthData)
const errors = (change: Partial<Draft>) => check({ ...good(), ...change }).errors

describe('birth form', () => {
  it('gives back every saved person unchanged', () => {
    for (const p of data.people as BirthData[]) expect(check(draftOf(p))).toEqual({ errors: {}, birth: p })
  })

  it('refuses impossible dates and times', () => {
    expect(errors({ day: '31', month: '2' }).day).toBe('กุมภาพันธ์ 2535 มี 29 วัน')
    expect(errors({ day: '30', month: '2', year: '2536' }).day).toBe('กุมภาพันธ์ 2536 มี 28 วัน')
    expect(errors({ day: '31', month: '4' }).day).toBe('เมษายนมี 30 วัน')
    expect(errors({ day: '29', month: '2' })).toEqual({})
    for (const day of ['', '0', '32', '1.5', 'x', '-1']) expect(errors({ day }).day).toBeTruthy()
    for (const hour of ['', '24', '-1', '8:0']) expect(errors({ hour }).hour).toBeTruthy()
    for (const minute of ['', '60', 'x']) expect(errors({ minute }).minute).toBeTruthy()
    for (const year of ['', '1992', '99', '2142', '2944']) expect(errors({ year }).year).toBeTruthy()
    expect(errors({ month: '' }).month).toBeTruthy()
  })

  it('understands Thai digits and guesses a CE year', () => {
    expect(check({ ...good(), day: '๒๕', year: '๒๕๓๕' }).birth).toMatchObject({ day: 25, year: 1992 })
    expect(ceSuggestion('1992')).toBe(2535)
    expect(ceSuggestion('2535')).toBeNull()
  })

  it('leaves it to Go whether the clocks skipped a time', () => {
    const d = { ...good(), day: '8', month: '3', year: '2569', hour: '2', minute: '30', timezone: 'America/New_York' }
    expect(check(d).birth).toMatchObject({ year: 2026, hour: 2, minute: 30 })
  })

  it('has a key of everything that is calculated with, and of nothing else', () => {
    const b = data.people[0] as BirthData
    expect(birthKey({ ...b, id: 9, name: 'x', place: 'y' })).toBe(birthKey(b))
    const others = { year: 1991, month: 1, day: 1, hour: 1, minute: 1, lat: 1, lon: 1, timezone: 'Asia/Tokyo' }
    for (const [field, value] of Object.entries(others)) expect(birthKey({ ...b, [field]: value })).not.toBe(birthKey(b))
  })

  it('needs coordinates and a real timezone', () => {
    expect(check(emptyDraft()).errors.place).toBeTruthy()
    expect(errors({ lat: '91' }).lat).toBeTruthy()
    expect(errors({ lon: '' }).lon).toBeTruthy()
    for (const timezone of ['', 'Local', 'Bangkok']) expect(errors({ timezone }).timezone).toBeTruthy()
  })

  it('drops old coordinates when the place changes', () => {
    const d = good()
    renamePlace(d, 'ขอนแก่น')
    expect(check(d).birth).toBeNull()
    pick(d, { name: 'เมืองขอนแก่น', province: 'ขอนแก่น', lat: 16.4, lon: 102.8, timezone: 'Asia/Bangkok' })
    expect(check(d).birth).toMatchObject({ place: 'เมืองขอนแก่น', lat: 16.4, lon: 102.8 })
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
    expect(oldNewYearHint({ day: '1', month: '2', year: '2480' })).toContain('2479')
    expect(oldNewYearHint({ day: '1', month: '4', year: '2480' })).toBe('')
    expect(oldNewYearHint({ day: '1', month: '2', year: '2484' })).toBe('')
  })
})
