// The drawing rules of the approved mockup, shared with app/internal/export/wheel.go.
// Aries is on top and the signs run counterclockwise. Angles are in degrees,
// counterclockwise from the right. Nothing here calculates astrology: signs and
// degrees come from the data.
import type { Body, Placement } from './types'

export const CENTRE = 500

const round = (n: number) => Math.round(n * 10) / 10

export function polar(angle: number, r: number, centre = CENTRE): [number, number] {
  const a = (angle * Math.PI) / 180
  return [round(centre + r * Math.cos(a)), round(centre - r * Math.sin(a))]
}

/** The angle of a longitude: Aries is centred on top. */
export const dialAngle = (longitude: number) => 75 + longitude
/** The middle of a sign, 1-12. */
export const signAngle = (sign: number) => 90 + (sign - 1) * 30

/** Turns a label along the ring, never upside down. */
export function tangent(angle: number): number {
  const a = ((angle % 360) + 360) % 360
  return round(90 - a + (a > 180 ? 180 : 0))
}

/** n lines from radius r1 to r2, starting at 0° Aries. */
export function rays(n: number, r1: number, r2: number): string {
  let d = ''
  for (let i = 0; i < n; i++) {
    const a = dialAngle((i * 360) / n)
    d += `M${polar(a, r1)}L${polar(a, r2)}`
  }
  return d
}

/**
 * Sign lords on the ตรียางค์ and นวางค์ rings. By tradition both Capricorn and
 * Aquarius are Saturn here, unlike the lordships in the table.
 */
const RING_LORDS: Body[] = [
  'Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter',
]
/** Lord of navamsa 0-107. */
export const navamsaLord = (i: number) => RING_LORDS[i % 12]
/** Lord of decanate 0-35: the 1st, 5th and 9th sign from its own. */
export const decanateLord = (i: number) => RING_LORDS[(Math.floor(i / 3) + (i % 3) * 4) % 12]

/** The one poison decanate (0-2) of each sign from Aries, and its kind: the table of app/internal/chart/poison.go. */
const POISON = [0, 1, 2, 2, 1, 0, 1, 2, 0, 2, 1, 0]
const POISON_KINDS = ['นาค', 'ครุฑ', 'สุนัข']
/** The kind of ตรียางค์พิษ of decanate 0-35, or "" when it is none. */
export const decanatePoison = (i: number) => (POISON[Math.floor(i / 3)] === i % 3 ? POISON_KINDS[i % 3] : '')
/** The decanate 0-35 of a real position. One on a boundary belongs to the next, with the tolerance of Go. */
export const decanateOf = (p: { sign: number; degreeInSign: number }) =>
  (p.sign - 1) * 3 + Math.min(2, Math.floor(p.degreeInSign / 10 + 1e-10))

export const bodiesIn = (p: Placement[], sign: number) => p.filter((x) => x.sign === sign).map((x) => x.body)

/** Rounding must not lift a planet over the edge of its sign. */
export const zodiac = (p: Placement) => (p.sign - 1) * 30 + Math.min(Math.max(p.degreeInSign, 0), 29.999)

/* Badges around the dial ---------------------------------------------------- */

export interface Badge {
  body: Body
  sign: number
  /** Where the body stands. */
  longitude: number
  /** Where its badge is drawn: moved aside from its neighbours, always inside its sign. */
  at: number
  /** 0 is nearest the dial; a crowded sign uses more circles. */
  tier: number
}

const MARGIN = 3.2 // degrees kept free at both edges of a sign
const ROOM = 30 - 2 * MARGIN
const GAP = 8.5 // wished distance between two badges

/** tierGap is the least distance, in degrees, of two badges on the same circle. */
export function spread(placements: Placement[], tierGap: number): Badge[] {
  const out: Badge[] = []
  for (let sign = 1; sign <= 12; sign++) {
    const here = placements.filter((p) => p.sign === sign).sort((a, b) => a.degreeInSign - b.degreeInSign)
    const n = here.length
    if (!n) continue
    const gap = n > 1 ? Math.min(GAP, ROOM / (n - 1)) : 0
    const tiers = n > 1 ? Math.max(1, Math.ceil(tierGap / gap - 1e-9)) : 1
    // Least movement that keeps the order and the gap (pool adjacent violators).
    const blocks: { sum: number; count: number }[] = []
    here.forEach((p, i) => {
      blocks.push({ sum: p.degreeInSign - i * gap, count: 1 })
      for (let k = blocks.length - 1; k > 0 && blocks[k - 1].sum / blocks[k - 1].count > blocks[k].sum / blocks[k].count; k--) {
        const last = blocks.pop()!
        blocks[k - 1].sum += last.sum
        blocks[k - 1].count += last.count
      }
    })
    let i = 0
    for (const b of blocks) {
      const start = Math.min(Math.max(b.sum / b.count, MARGIN), 30 - MARGIN - (n - 1) * gap)
      for (let k = 0; k < b.count; k++, i++) {
        out.push({
          body: here[i].body, sign, longitude: zodiac(here[i]),
          at: (sign - 1) * 30 + start + i * gap, tier: i % tiers,
        })
      }
    }
  }
  return out
}

/** Badges stand a little further out at the sides, where the sign names need width. */
export const badgeRadius = (at: number) => 474 + 9 * Math.abs(Math.cos((dialAngle(at) * Math.PI) / 180))

/** How far a degree label stands outside its badge; labels are wide, so more at the sides. */
export const labelOffset = (at: number) => 36 + 26 * Math.abs(Math.cos((dialAngle(at) * Math.PI) / 180))

/* The square-and-cross wheel ------------------------------------------------- */

export interface Cross { r: number; h: number }
export interface Spot { x: number; y: number; gap: number }

/**
 * The sign (1-12) of a point that lies at least margin away from every line of
 * the wheel, or 0. x and y count from the centre, y upward.
 */
export function signAt({ r, h }: Cross, x: number, y: number, margin: number): number {
  const ax = Math.abs(x), ay = Math.abs(y)
  if (Math.hypot(x, y) > r - margin) return 0
  if (ax < h - margin && ay > h + margin) return y > 0 ? 1 : 7
  if (ay < h - margin && ax > h + margin) return x < 0 ? 4 : 10
  if (ax > h + margin && ay > h + margin && Math.abs(ax - ay) / Math.SQRT2 > margin) {
    const steep = ay > ax
    if (x < 0) return y > 0 ? (steep ? 2 : 3) : steep ? 6 : 5
    return y < 0 ? (steep ? 8 : 9) : steep ? 12 : 11
  }
  return 0
}

const spotCache = new Map<string, Spot[]>()

/**
 * Room for n numerals in one sign, gap wide each. One, or two in the arms of the
 * cross, stand where the mockup puts them. Others go on the largest grid that
 * fits the cell, so they never touch a line or each other.
 */
export function spots(w: Cross, sign: number, n: number, gap: number): Spot[] {
  if (n === 0) return []
  const key = [w.r, w.h, sign, n, gap].join()
  let found = spotCache.get(key)
  if (!found) spotCache.set(key, (found = layOut(w, sign, n, gap)))
  return found
}

function layOut(w: Cross, sign: number, n: number, gap: number): Spot[] {
  const arm = (sign - 1) % 3 === 0
  const [mx, down] = polar(signAngle(sign), 0.7 * w.r, 0)
  const my = -down
  if (n === 1) return [{ x: mx, y: my, gap }]
  if (n === 2 && arm) return [{ x: mx - gap / 2, y: my, gap }, { x: mx + gap / 2, y: my, gap }]
  for (let g = gap; ; g *= 0.96) {
    let best: Spot[] | null = null
    let least = Infinity
    const reach = Math.ceil(w.r / g) * g
    for (let sx = 0; sx < 8; sx++) {
      for (let sy = 0; sy < 8; sy++) {
        const inside: Spot[] = []
        for (let y = reach + (sy * g) / 8; y > -w.r; y -= g) {
          for (let x = -reach - (sx * g) / 8; x < w.r; x += g) {
            if (signAt(w, x, y, g * 0.55) === sign) inside.push({ x, y, gap: g })
          }
        }
        if (inside.length < n) continue
        const far = (s: Spot) => Math.hypot(s.x - mx, s.y - my)
        const near = inside.sort((a, b) => far(a) - far(b)).slice(0, n)
        const total = near.reduce((sum, s) => sum + far(s), 0)
        if (total < least - 1e-6) [best, least] = [near, total]
      }
    }
    // Read like text: from the top, left to right.
    if (best) return centred(w, sign, best.sort((a, b) => (Math.abs(a.y - b.y) > 0.01 ? b.y - a.y : a.x - b.x)))
  }
}

/** Puts short rows under the middle of the longest one, where the cell allows it. */
function centred(w: Cross, sign: number, found: Spot[]): Spot[] {
  const rows: Spot[][] = []
  for (const s of found) {
    const row = rows.at(-1)
    if (row && Math.abs(row[0].y - s.y) < 0.01) row.push(s)
    else rows.push([s])
  }
  const middle = (row: Spot[]) => (row[0].x + row[row.length - 1].x) / 2
  const aim = middle(rows.reduce((a, b) => (b.length > a.length ? b : a)))
  for (const row of rows) {
    const by = aim - middle(row)
    if (row.every((s) => signAt(w, s.x + by, s.y, s.gap * 0.55) === sign)) for (const s of row) s.x += by
  }
  return found
}

/** The lines of the wheel around (c, c). */
export function crossLines({ r, h }: Cross, c: number): string {
  const e = round(Math.sqrt(r * r - h * h))
  const q = round(r * Math.SQRT1_2)
  let d = ''
  for (const s of [-h, h]) d += `M${c + s} ${c - e}V${c + e}M${c - e} ${c + s}H${c + e}`
  for (const x of [-1, 1]) for (const y of [-1, 1]) d += `M${c + x * h} ${c + y * h}L${c + x * q} ${c + y * q}`
  return d
}

/** The outline of one sign (1-12) around (c, c), to shade it. */
export function cellPath({ r, h }: Cross, sign: number, c: number): string {
  const e = Math.sqrt(r * r - h * h)
  const q = r * Math.SQRT1_2
  // Drawn for Aries on top, or for the cell left of it, and turned or mirrored from there.
  const turn = Math.floor((sign - 1) / 3)
  const corners: [number, number][] = [[[-h, h], [-h, e], [h, e], [h, h]], [[-h, h], [-h, e], [-q, q]], [[-h, h], [-e, h], [-q, q]]][(sign - 1) % 3] as [number, number][]
  const at = corners.map(([x, y]) => {
    for (let i = 0; i < turn; i++) [x, y] = [-y, x]
    return `${round(c + x)} ${round(c - y)}`
  })
  // The arc runs from the second corner to the third: with the clock, against it, with it.
  return `M${at[0]}L${at[1]}A${r} ${r} 0 0 ${[1, 0, 1][(sign - 1) % 3]} ${at[2]}${at[3] ? `L${at[3]}` : ''}Z`
}

/** The lotus border of the small wheels, 36 petals around (150, 150). */
export function petals(): string {
  let d = ''
  for (let i = 0; i < 36; i++) {
    const a = i * 10
    const at = (angle: number, r: number) => polar(angle, r, 150).join()
    d += `M${at(a, 128)}Q${at(a + 0.6, 137)} ${at(a + 5, 143)}Q${at(a + 9.4, 137)} ${at(a + 10, 128)}`
    d += `M${at(a + 2.5, 128)}L${at(a + 5, 136)}L${at(a + 7.5, 128)}`
  }
  return d
}

/* The inner ring of the dial, radius 176 to 236 ------------------------------ */

export interface RingSpot { body: Body; angle: number; r: number; size: number }

export function ringSpots(placements: Placement[]): RingSpot[] {
  const out: RingSpot[] = []
  for (let sign = 1; sign <= 12; sign++) {
    const bodies = bodiesIn(placements, sign)
    const half = Math.ceil(bodies.length / 2)
    const rows = bodies.length > 4
      ? [{ row: bodies.slice(0, half), r: 220, size: 17 }, { row: bodies.slice(half), r: 193, size: 17 }]
      : [{ row: bodies, r: 206, size: 22 }]
    for (const { row, r, size } of rows) {
      const step = Math.min(8, 27 / row.length)
      row.forEach((body, i) => {
        const angle = signAngle(sign) - (i - (row.length - 1) / 2) * step
        out.push({ body, angle, r, size: row.length > 5 ? 14 : size })
      })
    }
  }
  return out
}
