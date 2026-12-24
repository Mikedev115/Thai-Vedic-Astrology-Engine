// Where the planets really stand, for the picture of the sky in three dimensions.
// The charts do not use this: they are Suriyayat, from Go.
//
// Planets: Standish and Williams, "Approximate Positions of the Planets" (JPL),
// tables 2a and 2b. Moon: the largest terms of Meeus, Astronomical Algorithms,
// chapter 47. tests/astro.test.ts holds them against JPL Horizons.
import type { Body } from '../types'

export type Vec = [number, number, number]
export type World = 'Mercury' | 'Venus' | 'Mars' | 'Jupiter' | 'Saturn' | 'Uranus'
export const WORLDS: World[] = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus']
/** The bodies one can see. Rahu is the node of the Moon, and Thai Ketu exists in Suriyayat alone. */
export type Real = World | 'Sun' | 'Moon' | 'Rahu'

export interface Seen {
  /** Sidereal, Lahiri, in degrees, as in the charts. */
  lon: number
  lat: number
  /** Distance in astronomical units. */
  au: number
}

const RAD = Math.PI / 180
const DAY = 86_400_000
const LIGHT = 173.1446 // astronomical units a day
export const KM = 149_597_870.7
const sin = (d: number) => Math.sin(d * RAD)
const cos = (d: number) => Math.cos(d * RAD)
export const turn = (d: number) => ((d % 360) + 360) % 360

/** Julian centuries from J2000.0. UTC stands in for TT. */
export const centuries = (ms: number) => (ms - Date.UTC(2000, 0, 1, 12)) / DAY / 36525
/** Lahiri ayanamsa, the same as lahiri in app/internal/engine/lagna.go. */
export const lahiri = (T: number) => 23.857092 + (5028.796195 * T + 1.1054348 * T * T) / 3600

/** a, e, inclination, mean longitude, perihelion and node, each with its change in a century; then b, c, s and f. */
const ELEMENTS: Record<World | 'Earth', number[]> = {
  Mercury: [0.38709843, 0, 0.20563661, 0.00002123, 7.00559432, -0.00590158, 252.25166724, 149472.67486623, 77.45771895, 0.15940013, 48.33961819, -0.12214182],
  Venus: [0.72332102, -0.00000026, 0.00676399, -0.00005107, 3.39777545, 0.00043494, 181.9797085, 58517.8156026, 131.76755713, 0.05679648, 76.67261496, -0.27274174],
  Earth: [1.00000018, -0.00000003, 0.01673163, -0.00003661, -0.00054346, -0.01337178, 100.46691572, 35999.37306329, 102.93005885, 0.3179526, -5.11260389, -0.24123856],
  Mars: [1.52371243, 0.00000097, 0.09336511, 0.00009149, 1.85181869, -0.00724757, -4.56813164, 19140.29934243, -23.91744784, 0.45223625, 49.71320984, -0.26852431],
  Jupiter: [5.20248019, -0.00002864, 0.0485359, 0.00018026, 1.29861416, -0.00322699, 34.33479152, 3034.90371757, 14.27495244, 0.18199196, 100.29282654, 0.13024619, -0.00012452, 0.0606406, -0.35635438, 38.35125],
  Saturn: [9.54149883, -0.00003065, 0.05550825, -0.00032044, 2.49424102, 0.00451969, 50.07571329, 1222.11494724, 92.86136063, 0.54179478, 113.63998702, -0.25015002, 0.00025899, -0.13434469, 0.87320147, 38.35125],
  Uranus: [19.18797948, -0.00020455, 0.0468574, -0.0000155, 0.77298127, -0.00180155, 314.20276625, 428.49512595, 172.43404441, 0.09266985, 73.96250215, 0.05739699, 0.00058331, -0.97731848, 0.17689245, 7.67025],
}

interface Orbit { a: number; e: number; incl: number; peri: number; node: number; M: number }
function orbitOf(world: World | 'Earth', T: number): Orbit {
  const x = ELEMENTS[world]
  const at = (i: number) => x[i] + x[i + 1] * T
  const [b = 0, c = 0, s = 0, f = 0] = x.slice(12)
  return { a: at(0), e: at(2), incl: at(4), peri: at(8), node: at(10), M: at(6) - at(8) + b * T * T + c * cos(f * T) + s * sin(f * T) }
}

/** A point of an orbit by its eccentric anomaly in radians: from the Sun, ecliptic of J2000. */
function pointOf({ a, e, incl, peri, node }: Orbit, E: number): Vec {
  const [x, y] = [a * (Math.cos(E) - e), a * Math.sqrt(1 - e * e) * Math.sin(E)]
  const w = peri - node
  const [u, v] = [x * cos(w) - y * sin(w), x * sin(w) + y * cos(w)]
  return [u * cos(node) - v * sin(node) * cos(incl), u * sin(node) + v * cos(node) * cos(incl), v * sin(incl)]
}

function fromSun(world: World | 'Earth', T: number): Vec {
  const o = orbitOf(world, T)
  const M = (turn(o.M + 180) - 180) * RAD
  let E = M
  for (let i = 0; i < 9; i++) E -= (E - o.e * Math.sin(E) - M) / (1 - o.e * Math.cos(E))
  return pointOf(o, E)
}

const minus = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const size = (a: Vec) => Math.hypot(...a)
/** The zodiac of the charts is fixed to the stars, and so is the ecliptic of J2000. */
function seen(v: Vec): Seen {
  return { lon: turn(Math.atan2(v[1], v[0]) / RAD - lahiri(0)), lat: Math.atan2(v[2], Math.hypot(v[0], v[1])) / RAD, au: size(v) }
}

function moon(T: number): Seen {
  const L = 218.3164477 + 481267.88123421 * T
  const D = 297.8501921 + 445267.1114034 * T
  const S = 357.5291092 + 35999.0502909 * T
  const M = 134.9633964 + 477198.8675055 * T
  const F = 93.272095 + 483202.0175233 * T
  const lon = L + 6.288774 * sin(M) + 1.274027 * sin(2 * D - M) + 0.658314 * sin(2 * D) + 0.213618 * sin(2 * M) - 0.185116 * sin(S) -
    0.114332 * sin(2 * F) + 0.058793 * sin(2 * D - 2 * M) + 0.057066 * sin(2 * D - S - M) + 0.053322 * sin(2 * D + M) + 0.045758 * sin(2 * D - S) -
    0.040923 * sin(S - M) - 0.03472 * sin(D) - 0.030383 * sin(S + M) + 0.015327 * sin(2 * D - 2 * F)
  const lat = 5.128122 * sin(F) + 0.280602 * sin(M + F) + 0.277693 * sin(M - F) + 0.173237 * sin(2 * D - F) + 0.055413 * sin(2 * D - M + F) +
    0.046271 * sin(2 * D - M - F) + 0.032573 * sin(2 * D + F)
  const km = 385000.56 - 20905.355 * cos(M) - 3699.111 * cos(2 * D - M) - 2955.968 * cos(2 * D) - 569.925 * cos(2 * M)
  return { lon: turn(lon - lahiri(T)), lat, au: km / KM }
}

/** The mean ascending node of the Moon (Meeus, chapter 47), where eclipses happen. */
const node = (T: number) => turn(125.0445479 - 1934.1362891 * T - lahiri(T))

/** One planet from the middle of the Earth. */
export function seenWorld(world: World, ms: number, earth = fromSun('Earth', centuries(ms))): Seen {
  const T = centuries(ms)
  const v = minus(fromSun(world, T), earth)
  return seen(minus(fromSun(world, T - size(v) / LIGHT / 36525), earth)) // its light left earlier
}

/** What stands where at a moment, seen from the middle of the Earth. */
export function heavens(ms: number): Record<Real, Seen> {
  const T = centuries(ms)
  const earth = fromSun('Earth', T)
  const out = { Sun: seen(minus([0, 0, 0], earth)), Moon: moon(T), Rahu: { lon: node(T), lat: 0, au: 384400 / KM } } as Record<Real, Seen>
  for (const w of WORLDS) out[w] = seenWorld(w, ms, earth)
  return out
}

/** Degrees a day; below zero it moves backward (พักร). */
export function speed(body: Real, ms: number): number {
  const at = (t: number) => (WORLDS.includes(body as World) ? seenWorld(body as World, t) : heavens(t)[body]).lon
  return turn(at(ms + DAY / 2) - at(ms - DAY / 2) + 180) - 180
}

/** A planet or the Earth as it stands about the Sun, by the laws of Kepler. */
export const aroundSun = (world: World | 'Earth', ms: number): Seen => seen(fromSun(world, centuries(ms)))
/** Half the long axis of an orbit, in astronomical units, and one turn in days. */
export const AXIS = (world: World | 'Earth') => ELEMENTS[world][0]
export const PERIOD = (world: World | 'Earth') => (360 * 36525) / ELEMENTS[world][7]
/** The whole orbit about the Sun. */
export function orbit(world: World | 'Earth', ms: number, points: number): Seen[] {
  const o = orbitOf(world, centuries(ms))
  return Array.from({ length: points + 1 }, (_, i) => seen(pointOf(o, (i / points) * 2 * Math.PI)))
}

/** The path of the Moon, tilted 5.1° and crossing the ecliptic at Rahu. */
export function moonPath(ms: number, points: number): Seen[] {
  const n = node(centuries(ms))
  return Array.from({ length: points + 1 }, (_, i) => {
    const u = (i / points) * 360
    return { lon: turn(n + Math.atan2(sin(u) * cos(5.145), cos(u)) / RAD), lat: Math.asin(sin(u) * sin(5.145)) / RAD, au: 384400 / KM }
  })
}

/** From right ascension and declination to the zodiac of the charts, at a century. */
export function fromEquator(ra: number, dec: number, T: number): { lon: number; lat: number } {
  const e = 23.4392911 - 0.0130042 * T
  const [x, y, z] = [cos(dec) * cos(ra), cos(dec) * sin(ra), sin(dec)]
  return { lon: turn(Math.atan2(y * cos(e) + z * sin(e), x) / RAD - lahiri(T)), lat: Math.asin(z * cos(e) - y * sin(e)) / RAD }
}

/** Greenwich mean sidereal time in degrees (Meeus, equation 12.4): how far the Earth has turned. */
export const greenwich = (ms: number) => turn(280.46061837 + 360.98564736629 * centuries(ms) * 36525)

/** The angle between two bodies in the sky. */
export function apart(a: { lon: number; lat: number }, b: { lon: number; lat: number }): number {
  const c = sin(a.lat) * sin(b.lat) + cos(a.lat) * cos(b.lat) * cos(a.lon - b.lon)
  return Math.acos(Math.min(1, Math.max(-1, c))) / RAD
}

export const isReal = (body: Body): body is Real => body === 'Sun' || body === 'Moon' || body === 'Rahu' || (WORLDS as Body[]).includes(body)
