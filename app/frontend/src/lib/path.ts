// Where the planets are between two answers of Go. The timeline asks for a tile of
// positions at once and moves along it, so that no frame has to wait.
import { MAX_YEAR, MIN_YEAR } from './time'
import { PLANETS, type Body } from './types'

export interface Spot { body: Body; longitude: number; sign: number; degreeInSign: number }

const MINUTE = 60_000
/** Minutes between two points: fine for hours, coarse for years. */
const STEPS = [30, 180, 1440]
const POINTS = 256
/** 0 for moving by hours, 2 for moving by years. */
export type Level = 0 | 1 | 2

/** The years the timeline can reach, a little inside those of the engine. */
export const FIRST = Date.UTC(MIN_YEAR, 0, 2)
export const LAST = Date.UTC(MAX_YEAR, 11, 30)
export const inside = (ms: number) => Math.min(LAST, Math.max(FIRST, ms))

export const spotOf = (body: Body, longitude: number): Spot => {
  const x = ((longitude % 360) + 360) % 360
  const sign = Math.floor(x / 30) + 1
  return { body, longitude: x, sign, degreeInSign: x - (sign - 1) * 30 }
}

/** Between two angles, over 0° Aries where that is shorter. */
export const between = (a: number, b: number, part: number) => a + ((((b - a) % 360) + 540) % 360 - 180) * part

type Load = (from: string, minutes: number, count: number) => Promise<number[][]>

export class Path {
  #tiles = new Map<string, number[][]>()
  #asked = new Set<string>()
  #load: Load
  #arrived: () => void

  constructor(load: Load, arrived: () => void) {
    this.#load = load
    this.#arrived = arrived
  }

  /** The positions of a moment, from the finest tile that is here. Asks for what is missing around it. */
  at(ms: number, level: Level): Spot[] | null {
    const span = STEPS[level] * MINUTE * POINTS
    const i = Math.floor(ms / span)
    this.#want(level, i)
    this.#want(level, ms / span - i < 0.5 ? i - 1 : i + 1)
    for (const l of [level, 0, 1, 2] as Level[]) {
      const step = STEPS[l] * MINUTE
      const tile = Math.floor(ms / (step * POINTS))
      const points = this.#tiles.get(`${l} ${tile}`)
      if (!points) continue
      const x = ms / step - tile * POINTS
      const k = Math.min(POINTS - 1, Math.floor(x))
      return PLANETS.map((body, b) => spotOf(body, between(points[k][b], points[k + 1][b], x - k)))
    }
    return null
  }

  #want(level: Level, i: number) {
    const key = `${level} ${i}`
    if (this.#asked.has(key)) return
    this.#asked.add(key)
    this.#load(new Date(i * STEPS[level] * MINUTE * POINTS).toISOString(), STEPS[level], POINTS + 1).then((points) => {
      if (this.#tiles.size > 60) this.forget()
      this.#asked.add(key)
      this.#tiles.set(key, points)
      this.#arrived()
    }, () => this.#asked.delete(key)) // the next move asks again
  }

  /** Long journeys would fill the memory. */
  forget() {
    this.#tiles.clear()
    this.#asked.clear()
  }
}
