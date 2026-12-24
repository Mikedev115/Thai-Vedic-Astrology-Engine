// The birth form: what the user typed, and whether it can be sent to Go. Whether the
// time existed in its timezone is decided there.
import type { BirthData, Place } from './types'
import { BANGKOK, MAX_YEAR, MIN_YEAR, MONTHS, buddhist, daysIn, isZone, pad2 } from './time'

/** Everything stays text until it is valid, so typing is never corrected. */
export interface Draft {
  id: number
  name: string
  day: string
  month: string
  year: string // Buddhist
  hour: string
  minute: string
  place: string
  lat: string
  lon: string
  timezone: string
  /** Where the coordinates came from. A typed place name alone has none. */
  coords: 'none' | 'picked' | 'manual'
}

export type Field = 'name' | 'day' | 'month' | 'year' | 'hour' | 'minute' | 'place' | 'lat' | 'lon' | 'timezone'
export type Errors = Partial<Record<Field, string>>

export const emptyDraft = (): Draft => ({
  id: 0, name: '', day: '', month: '', year: '', hour: '', minute: '',
  place: '', lat: '', lon: '', timezone: BANGKOK, coords: 'none',
})

export const draftOf = (b: BirthData): Draft => ({
  id: b.id, name: b.name, day: String(b.day), month: String(b.month), year: String(buddhist(b.year)),
  hour: pad2(b.hour), minute: pad2(b.minute), place: b.place, lat: String(b.lat), lon: String(b.lon),
  timezone: b.timezone, coords: b.place ? 'picked' : 'manual',
})

/** Takes Thai digits too. */
export const arabic = (s: string) => s.trim().replace(/[๐-๙]/g, (d) => String(d.charCodeAt(0) - 0x0e50))

export function whole(s: string): number {
  const t = arabic(s)
  return /^\d{1,5}$/.test(t) ? Number(t) : NaN
}

function decimal(s: string): number {
  const t = arabic(s).replace('−', '-')
  return /^-?\d{1,3}(\.\d*)?$/.test(t) ? Number(t) : NaN
}

export interface DateText { day: string; month: string; year: string }
export interface TimeText { hour: string; minute: string }

/** The Buddhist year a CE year was probably meant to be, or null. */
export function ceSuggestion(year: string): number | null {
  const y = whole(year)
  return y >= 1800 && y < MIN_YEAR + 543 ? y + 543 : null
}

export function checkDate(d: DateText): Pick<Errors, 'day' | 'month' | 'year'> {
  const e: Pick<Errors, 'day' | 'month' | 'year'> = {}
  const [day, month, year] = [whole(d.day), whole(d.month), whole(d.year)]
  if (!d.day.trim()) e.day = 'ใส่วันที่'
  else if (!(day >= 1 && day <= 31)) e.day = 'วันที่ต้องเป็น 1 ถึง 31'
  if (!(month >= 1 && month <= 12)) e.month = 'เลือกเดือน'
  if (!d.year.trim()) e.year = 'ใส่ปี พ.ศ.'
  else if (ceSuggestion(d.year)) e.year = `${year} น่าจะเป็น ค.ศ.`
  else if (!(year >= buddhist(MIN_YEAR) && year <= buddhist(MAX_YEAR))) {
    e.year = `ใส่ปี พ.ศ. ${buddhist(MIN_YEAR)} ถึง ${buddhist(MAX_YEAR)}`
  }
  if (!e.day && !e.month && day > daysIn(e.year ? 2000 : year - 543, month)) {
    e.day = month === 2 && !e.year
      ? `กุมภาพันธ์ ${year} มี ${daysIn(year - 543, 2)} วัน`
      : `${MONTHS[month - 1]}มี ${daysIn(2000, month)} วัน`
  }
  return e
}

export function checkTime(t: TimeText): Pick<Errors, 'hour' | 'minute'> {
  const e: Pick<Errors, 'hour' | 'minute'> = {}
  const [hour, minute] = [whole(t.hour), whole(t.minute)]
  if (!t.hour.trim()) e.hour = 'ใส่ชั่วโมง'
  else if (!(hour <= 23)) e.hour = 'ชั่วโมงต้องเป็น 0 ถึง 23'
  if (!t.minute.trim()) e.minute = 'ใส่นาที'
  else if (!(minute <= 59)) e.minute = 'นาทีต้องเป็น 0 ถึง 59'
  return e
}

export function check(d: Draft): { errors: Errors; birth: BirthData | null } {
  const errors: Errors = { ...checkDate(d), ...checkTime(d) }
  const [lat, lon] = [decimal(d.lat), decimal(d.lon)]
  if (d.coords === 'none') {
    errors.place = d.place.trim() ? 'เลือกสถานที่จากรายการ หรือใส่พิกัดเอง' : 'ใส่สถานที่เกิด'
  } else {
    if (!(lat >= -90 && lat <= 90)) errors.lat = 'ละติจูดต้องเป็น -90 ถึง 90'
    if (!(lon >= -180 && lon <= 180)) errors.lon = 'ลองจิจูดต้องเป็น -180 ถึง 180'
  }
  const timezone = d.timezone.trim()
  if (!timezone) errors.timezone = 'เลือกเขตเวลาของสถานที่นี้'
  else if (!isZone(timezone)) errors.timezone = 'ไม่รู้จักเขตเวลานี้ ตัวอย่างที่ใช้ได้คือ Asia/Bangkok'
  if (Object.keys(errors).length) return { errors, birth: null }

  return {
    errors,
    birth: {
      id: d.id, name: d.name.trim(), year: whole(d.year) - 543, month: whole(d.month), day: whole(d.day),
      hour: whole(d.hour), minute: whole(d.minute), lat, lon, place: d.place.trim(), timezone,
    },
  }
}

export function pick(d: Draft, p: Place): void {
  d.place = placeText(p)
  d.lat = String(p.lat)
  d.lon = String(p.lon)
  d.timezone = p.timezone
  d.coords = 'picked'
}

/**
 * Always says the province, because districts of several provinces share a name.
 * Only the two forms that say it already stay alone, เมืองเชียงใหม่ and พระนครศรีอยุธยา.
 */
export const placeText = (p: Place) =>
  !p.province || p.name === p.province || p.name === `เมือง${p.province}` ? p.name : `${p.name} ${p.province}`

/** A new place name makes picked coordinates wrong, but not those typed by hand. */
export function renamePlace(d: Draft, text: string): void {
  d.place = text
  if (d.coords !== 'picked') return
  d.coords = 'none'
  d.lat = d.lon = ''
}

/** Before 1941 the Thai year began in April, so old papers give January to March the year before. */
export function oldNewYearHint(d: DateText): string {
  const year = whole(d.year)
  return whole(d.month) <= 3 && year >= buddhist(MIN_YEAR) && year < 2484
    ? `ก่อน พ.ศ. 2484 ปีไทยเปลี่ยนในเดือนเมษายน ถ้าเอกสารเก่าเขียน ${year - 1} ให้ใส่ ${year}`
    : ''
}

export const sameBirth = (a: BirthData, b: BirthData) =>
  a.name === b.name && a.year === b.year && a.month === b.month && a.day === b.day && a.hour === b.hour &&
  a.minute === b.minute && a.lat === b.lat && a.lon === b.lon && a.place === b.place && a.timezone === b.timezone

/** Whether the form holds something else than this birth; without one, whether it holds anything. */
export function edited(d: Draft, b: BirthData | null): boolean {
  if (!b) return [d.name, d.day, d.month, d.year, d.hour, d.minute, d.place, d.lat, d.lon].some((text) => text.trim())
  const typed = check(d).birth
  return !typed || !sameBirth(typed, b)
}

/** What every calculation depends on. The id, the name and the name of the place are only labels. */
export const birthKey = (b: BirthData) =>
  [b.year, b.month, b.day, b.hour, b.minute, b.lat, b.lon, b.timezone].join('|')
