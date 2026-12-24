// How a planet moves as the Earth sees it: forward, backward (พักร), slowly
// (มนท์) or fast (เสริด), and the way it takes through time, coloured by that.
//
// There are two skies, each with a pace of its own. The chart is Suriyayat, and Go
// says how its planets move (scan.Paces); Almanac below holds the answers. The real
// sky is Lahiri and is worked out here, with the limits of MyHora's Lahiri calendar.
import { api, type Api } from '../api'
import { PLANETS, type Body, type Pace } from '../types'
import { aroundSun, seenWorld, turn, type Seen, type Vec, type World } from './astro'

export type { Pace }
export const PACES: Record<Pace, { text: string; note: string; ink: Vec }> = {
  usual: { text: 'ปกติ', note: 'เดินหน้า', ink: [0.72, 0.78, 0.9] },
  back: { text: 'พักร', note: 'ถอยหลัง', ink: [1, 0.36, 0.72] },
  slow: { text: 'มนท์', note: 'ช้ากว่าปกติ', ink: [1, 0.74, 0.2] },
  fast: { text: 'เสริด', note: 'เร็วกว่าปกติ', ink: [0.2, 0.92, 0.72] },
}

const DAY = 86_400_000
/** Degrees a day: below the first it is slow, from the second on fast. The same as paceRules in app/internal/scan/pace.go; MyHora gives Uranus neither. */
export const LIMITS: Record<World, [number, number] | null> = {
  Mercury: [0.9, 1.7], Venus: [0.6, 1.25], Mars: [0.27, 0.68], Jupiter: [0.05, 0.2], Saturn: [0.025, 0.1], Uranus: null,
}
/** The pace on the real sky. */
export function paceOf(world: World, speed: number): Pace {
  if (speed < 0) return 'back'
  const limits = LIMITS[world]
  return !limits ? 'usual' : speed < limits[0] ? 'slow' : speed >= limits[1] ? 'fast' : 'usual'
}

/** Looks day by day for the next pace. at gives null where it is not known yet. */
function change(at: (days: number) => Pace | null, stride: number): { pace: Pace; days: number } | null {
  const now = at(0)
  for (let d = stride; now && d < 760; d += stride) {
    const pace = at(d)
    if (!pace) return null
    if (pace === now) continue
    let first = d - stride + 1
    while (first < d && at(first) === now) first++
    return { pace: at(first)!, days: first }
  }
  return null
}

/** Days in one answer of Go. */
const TILE = 400
/** Where the planets stand and how they move by Suriyayat, day by day. */
export class Almanac {
  #tiles = new Map<number, { lon: number[][]; pace: Pace[][] }>()
  #asked = new Set<number>()
  /** Changes when an answer arrives. */
  version = 0
  constructor(private arrived: () => void, private go: Pick<Api, 'SkyPath' | 'SkyPaces'> = api) {}

  /** Asks for the days about a moment that are not here yet. */
  want(ms: number, days: number) {
    for (let i = Math.floor((ms / DAY - days) / TILE); i <= Math.floor((ms / DAY + days) / TILE); i++) {
      if (this.#asked.has(i)) continue
      if (this.#asked.size > 60) { this.#asked.clear(); this.#tiles.clear() } // long journeys would fill the memory
      this.#asked.add(i)
      const from = new Date(i * TILE * DAY).toISOString()
      Promise.all([this.go.SkyPath(from, 1440, TILE), this.go.SkyPaces(from, TILE)]).then(([lon, pace]) => {
        this.#tiles.set(i, { lon, pace })
        this.version++
        this.arrived()
      }, () => this.#asked.delete(i)) // the next move asks again
    }
  }

  /** The day nearest to a moment; null while it is not known. */
  at(body: Body, ms: number): { lon: number; pace: Pace } | null {
    const day = Math.round(ms / DAY), i = Math.floor(day / TILE), k = PLANETS.indexOf(body)
    const tile = this.#tiles.get(i), row = day - i * TILE
    return tile?.pace[row] ? { lon: tile.lon[row][k], pace: tile.pace[row][k] } : null
  }

  next(body: Body, ms: number) { return change((d) => this.at(body, ms + d * DAY)?.pace ?? null, 1) }
}

/** Days between two points of a way. */
const STEP: Record<World, number> = { Mercury: 1, Venus: 3, Mars: 4, Jupiter: 6, Saturn: 6, Uranus: 6 }

export interface Point { t: number; /** From the Sun. */ sun: Seen; /** From the Earth. */ sky: Seen; pace: Pace }

/** The way of one planet. Points stand at fixed times, so that the next moment needs only one new one. */
export class Way {
  readonly step: number
  #points = new Map<number, Point>()
  constructor(readonly world: World) { this.step = STEP[world] * DAY }

  #point(k: number): Point {
    let p = this.#points.get(k)
    if (!p) {
      const t = k * this.step
      const [sky, next] = [seenWorld(this.world, t), seenWorld(this.world, t + DAY / 2)]
      const speed = (turn(next.lon - sky.lon + 180) - 180) * 2
      if (this.#points.size > 3000) this.#points.clear() // long journeys would fill the memory
      this.#points.set(k, (p = { t, sun: aroundSun(this.world, t), sky, pace: paceOf(this.world, speed) }))
    }
    return p
  }

  /** The points from so many days before a moment to so many after it. */
  about(ms: number, days: number): Point[] {
    const [from, to] = [Math.floor((ms - days * DAY) / this.step), Math.ceil((ms + days * DAY) / this.step)]
    return Array.from({ length: to - from + 1 }, (_, i) => this.#point(from + i))
  }

  /** What comes after the pace of today, and in how many days. */
  next(ms: number): { pace: Pace; days: number } | null {
    const at = (d: number) => {
      const t = ms + d * DAY
      return paceOf(this.world, turn(seenWorld(this.world, t + DAY / 2).lon - seenWorld(this.world, t - DAY / 2).lon + 180) - 180)
    }
    return change(at, STEP[this.world])
  }
}
