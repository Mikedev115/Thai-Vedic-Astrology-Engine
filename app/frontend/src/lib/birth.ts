// The sheet with the data of a birth, and whether it can be sent to Go. Whether the
// time existed in its timezone is decided there.
import type { BirthData, Place } from './types'
import { BANGKOK, MIN_YEAR, buddhist, isZone } from './time'

/** Date and time are picked, so they always exist. Coordinates can be typed and stay text until they are right. */
export interface Form {
  id: number
  name: string
  year: number // CE
  month: number
  day: number
  hour: number
  minute: number
  place: string
  lat: string
  lon: string
  timezone: string // '' when an online place came without one
}

export type Errors = Partial<Record<'lat' | 'lon' | 'timezone', string>>

export const blankForm = (): Form => ({
  id: 0, name: '', year: 1997, month: 1, day: 1, hour: 12, minute: 0,
  place: 'พระนคร กรุงเทพมหานคร', lat: '13.765', lon: '100.499', timezone: BANGKOK,
})

export const formOf = (b: BirthData): Form => ({ ...b, lat: String(b.lat), lon: String(b.lon) })

export const sameForm = (a: Form, b: Form) => (Object.keys(a) as (keyof Form)[]).every((k) => a[k] === b[k])

/** Takes Thai digits too. */
export const arabic = (s: string) => s.trim().replace(/[๐-๙]/g, (d) => String(d.charCodeAt(0) - 0x0e50))

function decimal(s: string): number {
  const t = arabic(s).replace('−', '-')
  return /^-?\d{1,3}(\.\d*)?$/.test(t) ? Number(t) : NaN
}

/** The Buddhist year of a typed CE year, such as 1992, which is no Buddhist year of this program; else null. */
export function fromCE(year: number): number | null {
  return year >= 1800 && year < buddhist(MIN_YEAR) ? buddhist(year) : null
}

export function check(f: Form): { errors: Errors; birth: BirthData | null } {
  const errors: Errors = {}
  const [lat, lon] = [decimal(f.lat), decimal(f.lon)]
  if (!(lat >= -90 && lat <= 90)) errors.lat = 'ละติจูดต้องเป็น -90 ถึง 90'
  if (!(lon >= -180 && lon <= 180)) errors.lon = 'ลองจิจูดต้องเป็น -180 ถึง 180'
  const timezone = f.timezone.trim()
  if (!timezone) errors.timezone = 'เลือกเขตเวลาของสถานที่นี้'
  else if (!isZone(timezone)) errors.timezone = 'ไม่รู้จักเขตเวลานี้ ตัวอย่างที่ใช้ได้คือ Asia/Bangkok'
  if (Object.keys(errors).length) return { errors, birth: null }
  const { id, year, month, day, hour, minute } = f
  return { errors, birth: { id, name: f.name.trim(), year, month, day, hour, minute, lat, lon, place: f.place.trim(), timezone } }
}

export function pick(d: Form, p: Place): void {
  d.place = placeText(p)
  d.lat = String(p.lat)
  d.lon = String(p.lon)
  d.timezone = p.timezone
}

/**
 * Always says the province, because districts of several provinces share a name.
 * Only the two forms that say it already stay alone, เมืองเชียงใหม่ and พระนครศรีอยุธยา.
 */
export const placeText = (p: Place) =>
  !p.province || p.name === p.province || p.name === `เมือง${p.province}` ? p.name : `${p.name} ${p.province}`

/** Before 1941 the Thai year began in April, so old papers give January to March the year before. */
export const oldNewYearHint = ({ year, month }: Pick<Form, 'year' | 'month'>): string =>
  month <= 3 && year < 1941
    ? `ก่อน พ.ศ. 2484 ปีไทยเปลี่ยนในเดือนเมษายน ถ้าเอกสารเก่าเขียน ${buddhist(year) - 1} ให้เลือก ${buddhist(year)}`
    : ''

export const sameBirth = (a: BirthData, b: BirthData) =>
  a.name === b.name && a.year === b.year && a.month === b.month && a.day === b.day && a.hour === b.hour &&
  a.minute === b.minute && a.lat === b.lat && a.lon === b.lon && a.place === b.place && a.timezone === b.timezone

/** What every calculation depends on. The id, the name and the name of the place are only labels. */
export const birthKey = (b: BirthData) =>
  [b.year, b.month, b.day, b.hour, b.minute, b.lat, b.lon, b.timezone].join('|')
