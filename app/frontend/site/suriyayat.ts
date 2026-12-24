// The Suriyayat positions of app/internal/engine/suriyayat.go, for the web page,
// which has no Go. Sources and rules are explained there. tests/suriyayat.test.ts
// holds this copy against answers of the Go program.
import { LIMITS, type Pace } from '../src/lib/space/pace'
import type { World } from '../src/lib/space/astro'
import { PLANETS, type Body } from '../src/lib/types'

const CIRCLE = 21600, HALF = 10800, QUARTER = 5400, SIGN = 1800, DAY = 86400, YEAR = 292207
type Round = (x: number) => number
const plain: Round = Math.floor
const smooth: Round = (x) => x
const mod = (x: number, m: number) => { const r = ((x % m) + m) % m; return r >= m ? 0 : r }
const nearest = (r: Round, x: number) => (r === smooth ? x : Math.floor(x + 0.5))

/** The horakhun of the civil day, and the seconds since its midnight. */
interface Clock { h: number; s: number }
/** Bangkok mean time, UTC+6:42, for which Thai almanacs are printed. */
function clock(ms: number, days = 0): Clock {
  const t = Math.floor(ms / 1000) + 24120
  const day = Math.floor(t / DAY)
  const s = t - day * DAY + days * DAY, shift = Math.floor(s / DAY)
  return { h: day + 2440588 - 1954167 + shift, s: s - shift * DAY }
}

const kammat = (r: Round, c: Clock) => 800 * (c.h - 1) - 373 + r((c.s * 800) / DAY)
function meanSun(r: Round, total: number) {
  let k = mod(total, YEAR)
  if (r === smooth) return (k * CIRCLE) / YEAR - 3
  const s = Math.floor(k / 24350)
  k -= s * 24350
  const d = Math.floor(k / 811)
  return s * SIGN + d * 60 + Math.floor((k - d * 811) / 14) - 3
}
function power(r: Round, c: Clock) {
  const k = kammat(r, c)
  return (Math.floor(k / YEAR) - 610) * CIRCLE + meanSun(r, k) - 23
}
function quadrant(anomaly: number): [number, number, number, number] {
  const a = mod(anomaly, CIRCLE)
  return a < QUARTER ? [a, QUARTER - a, -1, 1] : a < HALF ? [HALF - a, a - QUARTER, -1, -1]
    : a < HALF + QUARTER ? [a - HALF, HALF + QUARTER - a, 1, -1] : [CIRCLE - a, a - HALF - QUARTER, 1, 1]
}

const SUN = [0, 35, 67, 94, 116, 129, 134], MOON = [0, 77, 148, 209, 256, 286, 296]
function luminary(r: Round, mean: number, apogee: number, chaya: number[]) {
  const [bhuja, , s] = quadrant(mean - apogee)
  const i = Math.floor(bhuja / 900)
  const phala = i < 6 ? chaya[i] + r(((bhuja - i * 900) * (chaya[i + 1] - chaya[i])) / 900) : chaya[6]
  return mod(mean + s * phala, CIRCLE)
}
const sun = (r: Round, c: Clock) => luminary(r, meanSun(r, kammat(r, c)), 4800, SUN)
function moon(r: Round, c: Clock) {
  const d = c.h - 1
  const n = mod(d * 703 + 650 + r((c.s * 703) / DAY), 30 * 692)
  const tithi = Math.floor(n / 692), avoman = n - tithi * 692
  const mean = tithi * 720 + avoman + r(avoman / 25) - 40 + meanSun(r, kammat(r, c))
  return luminary(r, mean, r(((mod(d - 621, 3232) * DAY + c.s) * CIRCLE) / (3232 * DAY)) + 2, MOON)
}

function shadow(r: Round, arc: number) {
  const v = arc < SIGN ? arc * 8 : arc < 2 * SIGN ? 4 * 3600 + (arc - SIGN) * 6 : 7 * 3600 + (arc - 2 * SIGN) * 2
  return v + r(v / 60)
}
function planet(motion: (r: Round, s: number) => number, apse: number, chet: number, num: number, den: number, inner = false) {
  return (r: Round, c: Clock) => {
    const s = power(r, c)
    const ravi = mod(s, CIRCLE), mean = mod(motion(r, s), CIRCLE)
    const [base, against] = inner ? [ravi, mean] : [mean, ravi]
    let [bhuja, koti, bs, ks] = quadrant(base - apse)
    let divisor = chet + ks * r(nearest(r, shadow(r, koti) / 60) / 2)
    const first = base + bs * r((shadow(r, bhuja) * 60) / divisor)
    ;[bhuja, koti, bs, ks] = quadrant(first - against)
    const sb = shadow(r, bhuja)
    const payat = den ? r((divisor * num) / den) : num
    divisor = r(nearest(r, sb / 60) / 3) + payat + ks * nearest(r, shadow(r, koti) / 60)
    return mod(first + bs * r((sb * 60) / divisor), CIRCLE)
  }
}

const RULES: Partial<Record<Body, (r: Round, c: Clock) => number>> = {
  Sun: sun, Moon: moon,
  Mars: planet((r, s) => r(s / 2) + r((s * 16) / 505) + 5420, 7620, 2700, 4, 15),
  Mercury: planet((r, s) => s * 4 + r((s * 7) / 46) + 10642, 13200, 6000, 1260, 0, true),
  Jupiter: planet((r, s) => r(s / 12) + r(s / 1032) + 14297, 10320, 5520, 3, 7),
  Venus: planet((r, s) => r((s * 10) / 6) - r((s * 10) / 243) + 10944, 4800, 19200, 660, 0, true),
  Saturn: planet((r, s) => r(s / 30) + r((s * 6) / 10000) + 11944, 14820, 3780, 7, 6),
  Rahu: (r, c) => { const s = power(r, c); return mod(15150 - r(s / 20) - r(s / 265), CIRCLE) },
  Ketu: (r, c) => mod(-r(((mod(c.h - 345, 679) * DAY + c.s) * CIRCLE) / (679 * DAY)), CIRCLE),
  Uranus: planet((r, s) => r(s / 84) + r(s / 7224) + 16277, 7440, 38640, 21, 49),
}

/** Degrees from 0° Aries, for the ten bodies in the order of PLANETS. */
export const positions = (ms: number): number[] => PLANETS.map((b) => RULES[b]!(plain, clock(ms)) / 60)

/** Days before and after over which the speed is averaged: paceRules in app/internal/scan/pace.go. */
const AROUND: Record<World, number> = { Mercury: 0, Venus: 15, Mars: 36, Jupiter: 23, Saturn: 20, Uranus: 0 }
export function pace(world: World, ms: number): Pace {
  const at = (days: number) => RULES[world]!(smooth, clock(ms, days))
  const moved = (days: number) => mod(at(days) - at(-days) + HALF, CIRCLE) - HALF
  if (moved(0.5) < 0) return 'back'
  const limits = LIMITS[world], days = AROUND[world] + 0.5
  const speed = moved(days) / 60 / (2 * days)
  return !limits ? 'usual' : speed < limits[0] ? 'slow' : speed >= limits[1] ? 'fast' : 'usual'
}

const known = new Map<string, { lon: number; pace: Pace }>()
/** Stands in for the Almanac of the program, which asks Go. */
export const almanac = {
  version: 0,
  at(body: Body, ms: number) {
    const day = Math.round(ms / 86_400_000), key = `${body} ${day}`
    let x = known.get(key)
    if (!x) {
      if (known.size > 20_000) known.clear()
      known.set(key, (x = { lon: RULES[body]!(plain, clock(day * 86_400_000)) / 60, pace: pace(body as World, day * 86_400_000) }))
    }
    return x
  },
}
