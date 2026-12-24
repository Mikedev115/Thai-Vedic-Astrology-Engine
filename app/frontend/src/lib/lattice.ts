// The picture of Thailand. The program has no outline of the country, only the points of
// its districts: every point of a fine grid that is near enough to one of them is land,
// and belongs to the province of the nearest one.
import type { Place } from './types'

/** A degree of longitude is that much shorter than one of latitude in the middle of Thailand: cos 13.6°. */
export const FLAT = Math.cos((13.6 * Math.PI) / 180)

/** Where a point is on the flat map, in degrees of latitude: equirectangular, y to the north. */
export const flat = (p: { lat: number; lon: number }) => ({ x: p.lon * FLAT, y: p.lat })

/** Degrees between two points of the finest grid. The other two have two and four times that. */
export const STEP = 0.025
export const LEVELS = 3

export interface Land {
  province: string
  /** The middle of its districts. */
  x: number
  y: number
  box: [left: number, right: number, low: number, high: number]
  /** x, y, x, y… of the points: the coarse grid, then what each finer one adds. */
  dots: Float32Array[]
}

/** How far a district is looked for, in points of the grid. */
const FAR = 20
/** Between Hua Hin and Pattaya, up to the mouth of the Chao Phraya. */
const GULF = { west: 100.06, east: 100.87, south: 12.55, north: 13.47 }

const known = new WeakMap<Place[], Land[]>()
/** The same list gives the same picture, so it is worked out once. */
export function lattice(places: Place[]): Land[] {
  let lands = known.get(places)
  if (!lands) known.set(places, (lands = work(places)))
  return lands
}

function work(places: Place[]): Land[] {
  if (!places.length) return []
  const at = places.map(flat)
  const [left, low] = [Math.min(...at.map((p) => p.x)) - 1, Math.min(...at.map((p) => p.y)) - 1]
  const cols = Math.ceil((Math.max(...at.map((p) => p.x)) + 1 - left) / STEP)
  const rows = Math.ceil((Math.max(...at.map((p) => p.y)) + 1 - low) / STEP)

  // A district reaches as far as its neighbours are apart: little in a city, far in the forest.
  const reach = at.map((p) => {
    const near = [Infinity, Infinity, Infinity, Infinity] // the four nearest, in order
    for (const q of at) {
      if (q === p) continue
      let d = (p.x - q.x) ** 2 + (p.y - q.y) ** 2
      if (d >= near[3]) continue
      for (let k = 0; k < 4; k++) if (d < near[k]) [near[k], d] = [d, near[k]]
    }
    return Math.min(0.34, Math.max(0.1, near.reduce((sum, d) => sum + Math.sqrt(d), 0) / 4))
  })

  // The nearest district of every point, each one written around itself.
  const owner = new Int16Array(cols * rows).fill(-1)
  const away = new Float32Array(cols * rows).fill(Infinity)
  at.forEach((p, k) => {
    const [a, b] = [Math.round((p.x - left) / STEP), Math.round((p.y - low) / STEP)]
    for (let j = Math.max(0, b - FAR); j <= Math.min(rows - 1, b + FAR); j++) {
      const dy = (low + j * STEP - p.y) ** 2
      for (let i = Math.max(0, a - FAR); i <= Math.min(cols - 1, a + FAR); i++) {
        const d = (left + i * STEP - p.x) ** 2 + dy
        if (d < away[j * cols + i]) {
          away[j * cols + i] = d
          owner[j * cols + i] = k
        }
      }
    }
  })
  const nearest = (x: number, y: number) => {
    let [found, far] = [-1, Infinity]
    at.forEach((p, k) => {
      const d = (p.x - x) ** 2 + (p.y - y) ** 2
      if (d < far) [found, far] = [k, d]
    })
    return found
  }

  // Gaps between far districts are closed: the land grows by this many points, and shrinks again.
  const GROW = 9
  const disc: [number, number][] = []
  for (let j = -GROW; j <= GROW; j++) for (let i = -GROW; i <= GROW; i++) if (i * i + j * j <= GROW * GROW) disc.push([i, j])
  /** Every point beside or in the given ones. Only their edge has to be looked at. */
  const spread = (from: Uint8Array) => {
    const out = from.slice()
    for (let j = 1; j < rows - 1; j++) for (let i = 1; i < cols - 1; i++) {
      const c = j * cols + i
      if (!from[c] || (from[c - 1] && from[c + 1] && from[c - cols] && from[c + cols])) continue
      for (const [a, b] of disc) if (i + a >= 0 && i + a < cols && j + b >= 0 && j + b < rows) out[(j + b) * cols + i + a] = 1
    }
    return out
  }
  const grown = spread(Uint8Array.from(owner, (k, c) => +(k >= 0 && away[c] <= reach[k] ** 2)))
  const land = spread(grown.map((v) => 1 - v)).map((v) => 1 - v)

  // The head of the gulf is narrow enough to be closed as well, so it is opened again; its islands stay.
  const [west, east] = [GULF.west, GULF.east].map((lon) => (lon * FLAT - left) / STEP)
  for (let j = Math.ceil((GULF.south - low) / STEP); j <= (GULF.north - low) / STEP; j++) for (let i = Math.ceil(west); i <= east; i++) {
    if (away[j * cols + i] > 0.06 ** 2) land[j * cols + i] = 0
  }

  // What the sea cannot reach is land too, however far the next district is.
  const sea = new Uint8Array(cols * rows)
  const open = [0]
  sea[0] = 1
  while (open.length) {
    const c = open.pop()!
    const i = c % cols
    for (const n of [i ? c - 1 : -1, i < cols - 1 ? c + 1 : -1, c - cols, c + cols]) {
      if (n < 0 || n >= sea.length || sea[n] || land[n]) continue
      sea[n] = 1
      open.push(n)
    }
  }

  const lands = new Map<string, { of: Place[]; dots: number[][] }>()
  for (const p of places) {
    if (!lands.has(p.province)) lands.set(p.province, { of: [], dots: Array.from({ length: LEVELS }, () => []) })
    lands.get(p.province)!.of.push(p)
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const c = j * cols + i
    if (sea[c]) continue
    const x = left + i * STEP, y = low + j * STEP
    const k = owner[c] >= 0 ? owner[c] : nearest(x, y)
    lands.get(places[k].province)!.dots[(i | j) % 4 === 0 ? 0 : (i | j) % 2 === 0 ? 1 : 2].push(x, y)
  }

  return [...lands].map(([province, { of, dots }]) => {
    const own = of.map(flat)
    const mean = (f: (p: { x: number; y: number }) => number) => own.reduce((sum, p) => sum + f(p), 0) / own.length
    const box: Land['box'] = [Infinity, -Infinity, Infinity, -Infinity]
    for (const list of dots) for (let n = 0; n < list.length; n += 2) {
      if (list[n] < box[0]) box[0] = list[n]
      if (list[n] > box[1]) box[1] = list[n]
      if (list[n + 1] < box[2]) box[2] = list[n + 1]
      if (list[n + 1] > box[3]) box[3] = list[n + 1]
    }
    return { province, x: mean((p) => p.x), y: mean((p) => p.y), box, dots: dots.map((d) => Float32Array.from(d)) }
  })
}
