import type { Aspect, BirthData, Names, TransitEvent } from './types'

/** Cuts to the whole minute, so a planet never shows as 30°00′. Same rule as Go. */
export function degrees(x: number): string {
  let m = Math.floor(x * 60 + 1e-6)
  if (x < 30) m = Math.min(m, 30 * 60 - 1)
  return `${Math.floor(m / 60)}°${String(m % 60).padStart(2, '0')}′`
}

// The words the exports use.
const ASPECTS: Record<number, string> = { 0: 'กุม', 60: 'โยค', 90: 'จตุโกณ', 120: 'ตรีโกณ', 180: 'เล็ง' }
export const aspectName = (angle: number) => ASPECTS[angle] ?? `${angle}°`

export const personName = (b: BirthData) => b.name.trim() || 'ไม่ระบุชื่อ'

export const byOrb = (list: Aspect[] | null) => [...(list ?? [])].sort((x, y) => x.orb - y.orb)

/** 24.5, not 24.50 */
export const number = (x: number) => String(Math.round(x * 100) / 100)

export function eventText(e: TransitEvent, names: Names): string {
  const body = names.bodies[e.body]
  const from = names.signs[e.fromSign - 1]
  const to = names.signs[e.toSign - 1]
  if (e.kind === 'ingress') return `${body}ย้ายจาก${from}เข้า${to}`
  if (e.kind === 'retrograde') return `${body}เริ่มพักรใน${to}`
  return `${body}เลิกพักรใน${to}`
}
