// Draws the sky of a moment in three dimensions. The Sun stands in the middle and
// the planets go round it by the laws of Kepler: true directions from the Sun, true
// shapes of the orbits, true speeds. The sizes of the orbits are squeezed and the
// bodies enlarged, or nothing but the Sun could be seen. The zodiac about it shows
// where the Earth sees each body. Standing on the Earth, or with the Earth held in
// the middle, everything lies about the Earth and the directions from it are the true ones.
// From above it lies as the dial does: Aries on top.
import { dialAngle } from '../geometry'
import { Loop, Spring, nearest, still } from '../motion'
import type { Spot } from '../path'
import { PLANETS, type Body } from '../types'
import { AXIS, WORLDS, aroundSun, centuries, fromEquator, greenwich, heavens, moonPath, orbit, type Real, type Seen, type Vec, type World } from './astro'
import { FIGURES } from './figures'
import { PACES, Way, type Almanac, type Pace, type Point } from './pace'
import { BALL, FILL, LINE, LINE_INK, MILKY, PANE, PANE_INK, PLAIN_INK, SKY, STAR, STAR_INK, ballInk } from './shaders'
import { Skins, type Soon } from './skins'
import catalogue from './stars.tsv?raw'
import { CLOUD, RING_SIZE, SURFACES, ringPicture } from './surfaces'

/** From above as the dial, from the side, from outside with the Earth in the middle, standing on the Earth, or beside the chosen body. */
export type View = 'top' | 'side' | 'home' | 'earth' | 'near'
export interface Scene {
  ms: number
  /** The positions of the chart (Suriyayat). */
  spots: readonly Spot[]
  /** The zodiac shows where the bodies truly are, or where the chart has them. */
  real: boolean
  /** How the planets move by the chart, which is Suriyayat. */
  almanac: Almanac
  selected: Body | null
  /** Which chart the positions are of; when it changes the marks glide to the new ones. */
  chart: string
  /** The longitude of the ascendant, for a birth. */
  lagna: number | null
  view: View
}

/** What each body looks like: size from outside, and as degrees from the Earth, colour of its line, number in the shader, reach of its glow. */
const LOOK: Record<string, { r: number; eye: number; ink: Vec; kind: number; reach: number; pole: [number, number]; spin: number }> = {
  Sun: { r: 0.8, eye: 2.6, ink: [1, 0.78, 0.36], kind: 0, reach: 5, pole: [286.13, 63.87], spin: 0.01 },
  Moon: { r: 0.11, eye: 2.2, ink: [0.86, 0.88, 0.94], kind: 1, reach: 1.02, pole: [270, 66.56], spin: 0 },
  Mercury: { r: 0.17, eye: 0.8, ink: [0.8, 0.72, 0.62], kind: 2, reach: 1.02, pole: [281.01, 61.41], spin: 0.01 },
  Venus: { r: 0.27, eye: 1.2, ink: [1, 0.9, 0.66], kind: 3, reach: 1.12, pole: [272.76, 67.16], spin: -0.02 },
  Earth: { r: 0.32, eye: 0, ink: [0.4, 0.65, 1], kind: 4, reach: 1.2, pole: [0, 90], spin: 0 },
  Mars: { r: 0.21, eye: 1, ink: [1, 0.46, 0.28], kind: 5, reach: 1.1, pole: [317.68, 52.89], spin: 0.03 },
  Jupiter: { r: 0.58, eye: 1.7, ink: [0.98, 0.78, 0.56], kind: 6, reach: 1.02, pole: [268.06, 64.5], spin: 0.06 },
  Saturn: { r: 0.4, eye: 1.2, ink: [0.95, 0.82, 0.55], kind: 7, reach: 2.4, pole: [40.59, 83.54], spin: 0.06 },
  Uranus: { r: 0.32, eye: 0.8, ink: [0.58, 0.9, 0.94], kind: 8, reach: 2.05, pole: [257.31, -15.18], spin: 0.04 },
  Rahu: { r: 0.1, eye: 1.5, ink: [0.68, 0.64, 0.84], kind: 9, reach: 3.2, pole: [270, 66.56], spin: 0 },
  Ketu: { r: 0.09, eye: 1, ink: [0.58, 0.7, 0.8], kind: 10, reach: 1.02, pole: [270, 66.56], spin: 0.1 },
}
/** Half the long axis of each orbit as it is drawn. Even at their nearest no two bodies touch. */
const ROOM: Record<World | 'Earth', number> = { Mercury: 1.75, Venus: 2.75, Earth: 4.1, Mars: 5.9, Jupiter: 7.7, Saturn: 9.6, Uranus: 11.4 }
/** What goes about the Earth: how far away it is drawn. */
const MOON = 0.75, THAI_KETU = 0.95
const BODIES = PLANETS.filter((b) => LOOK[b])

const BAND = 12.9
/** The zodiac reaches 8° to both sides of the way of the Sun; every planet here stays inside, Venus almost. */
const HALF = 8
const GLOBE = 16
/** Where a distance from the Earth is drawn when the Earth is the middle. The Moon is far too near for the same rule. */
const squeeze = (au: number) => (au < 0.02 ? 1.35 : 4.35 + 1.9 * Math.log(au))
const KETU = 2.1
/** Days before and after today in which the orbit shows the pace: a whole turn, or for the slow ones some years. */
const SPAN: Record<World, number> = { Mercury: 44, Venus: 112.4, Mars: 343.5, Jupiter: 600, Saturn: 760, Uranus: 1100 }
/** The same for the way on the zodiac. */
const LOOP: Record<World, number> = { Mercury: 62, Venus: 140, Mars: 230, Jupiter: 300, Saturn: 380, Uranus: 400 }

const RAD = Math.PI / 180
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const minus = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const times = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k]
const unit = (a: Vec) => times(a, 1 / (Math.hypot(...a) || 1))
/** From the zodiac into the picture. North is up. */
export function place(lon: number, lat: number, r: number): Vec {
  const a = dialAngle(lon) * RAD, b = lat * RAD
  return [r * Math.cos(b) * Math.cos(a), r * Math.sin(b), -r * Math.cos(b) * Math.sin(a)]
}
const mix = (a: Vec, b: Vec, k: number): Vec => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
const plus = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
/** A point of an orbit about the Sun: the ellipse keeps its shape. */
const onOrbit = (w: World | 'Earth', p: Seen, lon = p.lon) => place(lon, p.lat, (ROOM[w] * p.au) / AXIS(w))
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

interface Mark { body: Body; node: HTMLElement; dy: number; w: number; h: number }
interface Program { program: WebGLProgram; at: Record<string, WebGLUniformLocation | null> }
interface Shape { vao: WebGLVertexArrayObject; count: number }
interface Buffer { vao: WebGLVertexArrayObject; buffer: WebGLBuffer; count: number; key: string }
interface Gpu {
  gl: WebGL2RenderingContext
  star: Program; line: Program; pane: Program; plain: Program
  /** These come later: the light on the bodies by kind, their surfaces, the Milky Way and the land of the Earth. */
  balls: (Program | undefined)[]; skins: Skins; sky: Program | null; milky: WebGLTexture | null; land: WebGLTexture
  rings: Record<number, WebGLTexture>
  far: Shape; figures: Shape; panes: Shape; still: Shape
  /** Lines that change: the whole orbits, hardly ever; the ways of the planets about the Sun and about the Earth, with the days; the rest in each frame. */
  orbits: Buffer; ways: Buffer; loops: Buffer; moving: Buffer
  none: WebGLVertexArrayObject
  /** What is left to do, in order. Each says whether it is done. */
  later: (() => boolean)[]
}

/** How much work a frame may be: sharpness, size of the surfaces, and half the frames. A slow computer goes down by itself. */
const LEVELS = [
  { ratio: 2, skin: 1024, half: false },
  { ratio: 1.25, skin: 1024, half: false },
  { ratio: 1, skin: 512, half: true },
  { ratio: 0.7, skin: 256, half: true },
]
const KEEP = 'space-level-2'
function rememberedLevel(): number {
  try { return Math.min(LEVELS.length - 1, Math.max(0, Number(localStorage.getItem(KEEP)) || 0)) } catch { return 0 }
}

/** The elements of the signs in turn: fire, earth, air and water. */
const ELEMENTS: Vec[] = [[1, 0.42, 0.3], [0.45, 0.85, 0.42], [1, 0.82, 0.36], [0.36, 0.66, 1]]
export const signColour = (sign: number) => `rgb(${ELEMENTS[sign % 4].map((x) => Math.round((0.35 + 0.65 * x) * 255)).join(' ')})`

/* Stars ---------------------------------------------------------------------- */

const STARS = catalogue.split(/\r?\n/).filter((l) => l && !l.startsWith('#')).map((l) => {
  const [lon, lat, mag, bv, name] = l.split('\t')
  return { lon: Number(lon) - 23.857092, lat: Number(lat), mag: Number(mag), bv: Number(bv), name }
})
/** A star of B-V 0 is blue, one of 1.5 orange. */
function tint(bv: number): Vec {
  const t = Math.min(1, Math.max(0, (bv + 0.2) / 1.8))
  return t < 0.4 ? [0.68 + 0.8 * t, 0.79 + 0.52 * t, 1] : [1, 1 - (t - 0.4) * 0.42, 1 - (t - 0.4) * 0.95]
}

/** Pieces of lines, as the shader takes them. */
class Lines {
  data = new Float32Array(14 * 512)
  count = 0
  add(a: Vec, b: Vec, ink: Vec, alpha: number, width: number, kind = 0, from = 0, to = 1) {
    let i = this.count++ * 14
    if (i + 14 > this.data.length) {
      const more = new Float32Array(this.data.length * 2)
      more.set(this.data)
      this.data = more
    }
    const d = this.data
    d[i++] = a[0]; d[i++] = a[1]; d[i++] = a[2]; d[i++] = from
    d[i++] = b[0]; d[i++] = b[1]; d[i++] = b[2]; d[i++] = to
    d[i++] = ink[0]; d[i++] = ink[1]; d[i++] = ink[2]; d[i++] = alpha
    d[i++] = width; d[i] = kind
  }
  get used() { return this.data.subarray(0, this.count * 14) }
}

/** The zodiac and the constellations, which never move. */
function frame(): Lines {
  const out = new Lines()
  const white: Vec = [0.92, 0.94, 1]
  for (let i = 0; i < 240; i++) {
    const [a, b] = [i * 1.5, (i + 1) * 1.5]
    for (const lat of [-HALF, HALF]) out.add(place(a, lat, BAND), place(b, lat, BAND), white, 0.8, 2, 3)
    out.add(place(a, 0, BAND), place(b, 0, BAND), [1, 0.8, 0.45], 0.3, 1.5, 3) // the way of the Sun
  }
  for (let d = 0; d < 360; d++) {
    if (d % 30 === 0) out.add(place(d, -HALF - 1.6, BAND), place(d, HALF, BAND), white, 1, 2.6, 3)
    else {
      const long = d % 10 === 0 ? 1.5 : d % 5 === 0 ? 1.1 : 0.6
      out.add(place(d, -HALF, BAND), place(d, -HALF + long, BAND), white, 0.6, 1.5, 3)
    }
  }
  const named = new Map(STARS.map((s) => [s.name, s]))
  for (const [p, q, sign] of FIGURES) {
    const [a, b] = [named.get(p), named.get(q)]
    if (!a || !b) continue
    const ink = ELEMENTS[sign % 4].map((x) => 0.3 + 0.7 * x) as Vec
    const [from, to] = [place(a.lon, a.lat, GLOBE), place(b.lon, b.lat, GLOBE)]
    out.add(from, to, ink, 0.16, 9, 3)
    out.add(from, to, ink, 0.95, 2.2, 3)
  }
  return out
}

/* The graphics card ------------------------------------------------------------ */

/** A program that is being made. The card works on it while the picture goes on. */
interface Making { program: WebGLProgram; shaders: WebGLShader[] }

function make(gl: WebGL2RenderingContext, vertex: string, ink: string): Making {
  const program = gl.createProgram()!
  const shaders = ([[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, ink]] as const).map(([type, text]) => {
    const s = gl.createShader(type)!
    gl.shaderSource(s, text)
    gl.compileShader(s)
    gl.attachShader(program, s)
    return s
  })
  gl.linkProgram(program)
  return { program, shaders }
}

/** Waits for the program if it is not ready, and finds its uniforms. */
function finish(gl: WebGL2RenderingContext, { program, shaders }: Making): Program {
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
    throw new Error([gl.getProgramInfoLog(program), ...shaders.map((s) => gl.getShaderInfoLog(s))].filter(Boolean).join('\n'))
  }
  for (const s of shaders) gl.deleteShader(s)
  const at: Program['at'] = {}
  for (let i = 0; i < (gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) ?? 0); i++) {
    const name = gl.getActiveUniform(program, i)!.name
    at[name] = gl.getUniformLocation(program, name)
  }
  return { program, at }
}

function picture(gl: WebGL2RenderingContext): WebGLTexture {
  const t = gl.createTexture()!
  gl.bindTexture(gl.TEXTURE_2D, t)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  return t
}

function landMap(land: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  const [w, h] = [canvas.width, canvas.height] = [1536, 768]
  const c = canvas.getContext('2d')!
  c.fillRect(0, 0, w, h)
  c.fillStyle = '#fff'
  c.filter = 'blur(1px)'
  c.beginPath()
  for (const line of land.split(/\r?\n/)) {
    if (!line || line.startsWith('#')) continue
    line.split(' ').forEach((p, i) => {
      const [lon, lat] = p.split(',').map(Number)
      c[i ? 'lineTo' : 'moveTo'](((lon + 180) / 360) * w, ((90 - lat) / 180) * h)
    })
    c.closePath()
  }
  c.fill('evenodd')
  return canvas
}

function starArray(gl: WebGL2RenderingContext, stars: typeof STARS, r: number) {
  const data = new Float32Array(stars.flatMap((s) => [...place(s.lon, s.lat, r), s.mag, ...tint(s.bv)]))
  const vao = gl.createVertexArray()!
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 28, 0)
  gl.enableVertexAttribArray(1)
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 28, 16)
  return { vao, count: stars.length }
}

function lineArray(gl: WebGL2RenderingContext): Buffer {
  const vao = gl.createVertexArray()!
  const buffer = gl.createBuffer()!
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  for (const [i, n, at] of [[0, 4, 0], [1, 4, 16], [2, 4, 32], [3, 2, 48]]) {
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i, n, gl.FLOAT, false, 56, at)
    gl.vertexAttribDivisor(i, 1)
  }
  return { vao, buffer, count: 0, key: '' }
}

/** Fills lines that change, when their key is another one. */
function load(gl: WebGL2RenderingContext, to: Buffer, key: string, fill: (lines: Lines) => void) {
  if (to.key === key) return
  const lines = new Lines()
  fill(lines)
  to.key = key
  to.count = lines.count
  gl.bindBuffer(gl.ARRAY_BUFFER, to.buffer)
  gl.bufferData(gl.ARRAY_BUFFER, lines.used, gl.DYNAMIC_DRAW)
}

function ringArray(gl: WebGL2RenderingContext, planet: 'Saturn' | 'Uranus'): WebGLTexture {
  const t = picture(gl)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, RING_SIZE, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, ringPicture(planet))
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  return t
}

function paneArray(gl: WebGL2RenderingContext): Shape {
  const data: number[] = []
  const PARTS = 12
  for (let sign = 0; sign < 12; sign++) for (let i = 0; i < PARTS; i++) {
    const corner = (x: number, y: number) => data.push(...place((sign + x) * 30, -HALF + y * 2 * HALF, BAND), x, y, sign, ...ELEMENTS[sign % 4])
    const [a, b] = [i / PARTS, (i + 1) / PARTS]
    for (const [x, y] of [[a, 0], [b, 0], [a, 1], [a, 1], [b, 0], [b, 1]]) corner(x, y)
  }
  const vao = gl.createVertexArray()!
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW)
  for (let i = 0; i < 3; i++) {
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12)
  }
  return { vao, count: data.length / 9 }
}

/**
 * Makes what the first picture needs: stars, lines, signs and plain spheres. The
 * large programs and pictures follow one by one, so that no frame waits for them.
 */
function start(canvas: HTMLCanvasElement): Gpu | null {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' })
  if (!gl) return null
  const first = [make(gl, STAR, STAR_INK), make(gl, LINE, LINE_INK), make(gl, PANE, PANE_INK), make(gl, BALL, PLAIN_INK)]
  const [star, line, pane, plain] = first.map((m) => finish(gl, m))

  const used = new Set(FIGURES.flatMap(([a, b]) => [a, b]))
  const fixed = lineArray(gl)
  const lines = frame()
  gl.bufferData(gl.ARRAY_BUFFER, lines.used, gl.STATIC_DRAW)
  const [land, none] = [picture(gl), gl.createVertexArray()!]
  const painters = new Map<number, Soon>()
  const gpu: Gpu = {
    gl, star, line, pane, plain, balls: [], skins: new Skins(gl, painters, land, none), sky: null, milky: null, land, none,
    rings: { 7: ringArray(gl, 'Saturn'), 8: ringArray(gl, 'Uranus') },
    far: starArray(gl, STARS.filter((s) => !used.has(s.name)), 1), figures: starArray(gl, STARS.filter((s) => used.has(s.name)), GLOBE),
    panes: paneArray(gl), still: { vao: fixed.vao, count: lines.count }, orbits: lineArray(gl), ways: lineArray(gl), loops: lineArray(gl), moving: lineArray(gl), later: [],
  }
  // No land until its picture is here.
  gl.bindTexture(gl.TEXTURE_2D, gpu.land)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]))

  const ready = gl.getExtension('KHR_parallel_shader_compile')
  /** Starts a program at once; use gets it as soon as the card has made it. */
  const soon = (vertex: string, ink: string, use: (p: Program) => void) => {
    let making: Making | null = null
    return () => {
      if (!making) { making = make(gl, vertex, ink); return false }
      if (ready && !gl.isContextLost() && !gl.getProgramParameter(making.program, ready.COMPLETION_STATUS_KHR)) return false
      use(finish(gl, making))
      return true
    }
  }
  // The painters are made when the first tile is wanted, and stay for the sharper pictures.
  for (const [kind, { ink }] of Object.entries(SURFACES)) {
    let done: Program | null = null
    let making: (() => boolean) | null = null
    painters.set(Number(kind), () => {
      making ??= soon(FILL, ink, (p) => (done = p))
      if (!done) making()
      return done
    })
  }
  let map: string | null = null
  gpu.later = [
    () => {
      if (map === null) {
        map = ''
        import('./land.txt?raw').then((m) => (map = m.default), () => (map = null)) // the next frame asks again
      }
      if (!map) return false
      gl.bindTexture(gl.TEXTURE_2D, gpu.land)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, landMap(map))
      gl.generateMipmap(gl.TEXTURE_2D)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      for (const kind of [4, CLOUD]) gpu.skins.first(kind)
      return true
    },
    // The largest on screen first.
    ...['Sun', 'Earth', 'Jupiter', 'Saturn', 'Moon', 'Venus', 'Mars', 'Uranus', 'Mercury', 'Rahu', 'Ketu'].map((body) => {
      const { kind } = LOOK[body]
      if (SURFACES[kind] && kind !== 4) gpu.skins.first(kind)
      return soon(BALL, ballInk(kind), (p) => (gpu.balls[kind] = p))
    }),
    soon(FILL, SKY, (p) => (gpu.sky = p)),
    soon(FILL, MILKY, (p) => (gpu.milky = milkyWay(gl, p, gpu.none))),
  ]
  return gpu
}

/** Paints the Milky Way once into a picture of the whole sky. */
function milkyWay(gl: WebGL2RenderingContext, { program, at }: Program, none: WebGLVertexArrayObject): WebGLTexture {
  const milky = picture(gl)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1024, 512, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
  const buffer = gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER, buffer)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, milky, 0)
  gl.viewport(0, 0, 1024, 512)
  gl.disable(gl.DEPTH_TEST)
  gl.disable(gl.BLEND)
  gl.useProgram(program)
  gl.bindVertexArray(none)
  // The pole and the middle of the galaxy, J2000.
  const [pole, middle] = [fromEquator(192.859, 27.128, 0), fromEquator(266.405, -28.936, 0)]
  gl.uniform3fv(at.pole, place(pole.lon, pole.lat, 1))
  gl.uniform3fv(at.middle, place(middle.lon, middle.lat, 1))
  gl.drawArrays(gl.TRIANGLES, 0, 3)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  gl.deleteFramebuffer(buffer)
  gl.deleteProgram(program)
  return milky
}

/* The picture ------------------------------------------------------------------- */

export class Space {
  #gpu: Gpu | null
  #scene: Scene | null = null
  #sky: ReturnType<typeof heavens> | null = null
  #skyAt = NaN
  #source = ''
  #sun = new Map<World | 'Earth', Seen>()
  #ways = new Map(WORLDS.map((w) => [w, new Way(w)]))
  #moonWay: Seen[] = []
  #lines = new Lines()
  #marks: Mark[] = []
  #signs: HTMLElement[] = []
  #on = false
  #loop = new Loop((dt, now) => this.#draw(dt, now))
  #size: ResizeObserver
  #width = 0
  #height = 0
  #ratio = 1

  #yaw = new Spring(0, 6)
  #pitch = new Spring(90, 5)
  #far = new Spring(Math.log(49), 5)
  #wide = new Spring(36, 5)
  #zoom = new Spring(1, 10)
  /** 0 standing on the Earth, 1 outside. */
  #out = new Spring(1, 5)
  /** 0 with the Earth in the middle, 1 with the Sun. */
  #solar = new Spring(1, 5)
  #target: Vec = [0, 0, 0]
  /** What is left of the way from the last thing looked at to the next. */
  #slide = [new Spring(0, 5), new Spring(0, 5), new Spring(0, 5)]
  #follow = NaN
  #lift = new Spring(0, 5)
  /** Longitudes as they are drawn: from the Earth by body, from the Sun by "o " and body. They glide when the moment jumps. */
  #lon = new Map<string, { x: number; to: number; off: Spring }>()
  #chosen = new Map<Body, Spring>()
  #turned = new Spring(0, 5)
  #hand: { x: number; y: number; far: number } | null = null
  #places = new Map<string, Vec>()
  /** How far a body is from the Earth for one who stands on it. */
  #away = new Map<string, number>()
  #earthMark: HTMLElement | null = null
  #camera = new Float32Array(16)

  /** This computer can draw it. */
  readonly works: boolean

  constructor(private canvas: HTMLCanvasElement, private pick: (body: Body | null) => void) {
    this.#gpu = start(canvas)
    this.works = !!this.#gpu
    this.#size = new ResizeObserver(() => {
      this.#fit()
      if (this.#on) {
        this.#draw(0, performance.now()) // a canvas of a new size is empty
        this.#loop.wake()
      }
    })
    this.#size.observe(canvas)
    canvas.addEventListener('pointerdown', this.#down)
    canvas.addEventListener('pointermove', this.#move)
    canvas.addEventListener('pointerup', this.#up)
    canvas.addEventListener('pointercancel', () => (this.#hand = null))
    canvas.addEventListener('wheel', this.#wheel, { passive: false })
    canvas.addEventListener('webglcontextlost', this.#lost)
    canvas.addEventListener('webglcontextrestored', this.#back)
  }
  #fit() {
    this.#width = this.canvas.clientWidth
    this.#height = this.canvas.clientHeight
    const { ratio } = LEVELS[this.#level]
    this.#ratio = ratio < 1 ? ratio : Math.min(devicePixelRatio || 1, ratio)
    this.canvas.width = Math.max(1, Math.round(this.#width * this.#ratio))
    this.canvas.height = Math.max(1, Math.round(this.#height * this.#ratio))
  }

  /** Goes down a level when frames keep coming late. What this computer can do is remembered. */
  #level = rememberedLevel()
  #late = { sum: 0, count: 0 }
  #judge(gap: number) {
    if (this.#gpu!.later.length || this.#gpu!.skins.busy || gap <= 0 || gap > 250) return // still loading, or the window was away
    const l = this.#late
    l.sum += gap
    if (++l.count < 45) return
    const mean = l.sum / l.count
    this.#late = { sum: 0, count: 0 }
    if (mean < 27 || this.#level === LEVELS.length - 1) return
    this.#level += mean > 60 ? Math.min(2, LEVELS.length - 1 - this.#level) : 1
    try { localStorage.setItem(KEEP, String(this.#level)) } catch { /* it is found out again next time */ }
    this.#fit()
  }
  #frameAt = 0
  #paintedAt = 0

  #lost = (e: Event) => { e.preventDefault(); this.#gpu = null }
  #back = () => { this.#gpu = start(this.canvas); this.#loop.wake() }

  /** Nobody looks any more. What was made stays, and the next show starts from the beginning. */
  rest() {
    this.#on = false
    this.#loop.stop()
    this.#scene = this.#hand = null
    this.#marks = []
    this.#signs = []
    this.#earthMark = null
    this.#lon.clear()
    this.#chosen.clear()
    this.#yaw.set(0, true)
    this.#far.set(Math.log(49), true)
    this.#wide.set(36, true)
    this.#zoom.set(1, true)
    this.#lift.set(0, true)
    this.#target = [0, 0, 0]
    this.#seen = 'Sun'
    this.#frameAt = this.#paintedAt = 0
    this.#late = { sum: 0, count: 0 }
  }

  /** The labels, which are ordinary buttons over the canvas. */
  labels(marks: Map<Body, HTMLElement>, signs: HTMLElement[], earth: HTMLElement | null) {
    this.#earthMark = earth
    this.#marks = [...marks].map(([body, node]) => ({ body, node, dy: 0, w: 0, h: 0 }))
    this.#signs = signs
    this.#loop.wake()
  }

  show(scene: Scene) {
    const before = this.#scene
    this.#scene = scene
    if (!before) {
      // It starts as the dial that was here a moment ago, and leans back from there.
      this.#pitch.set(90, true)
      this.#turned.set(greenwich(scene.ms), true)
      this.#out.set(scene.view === 'earth' ? 0 : 1, true)
      this.#solar.set(scene.view === 'earth' || scene.view === 'home' ? 0 : 1, true)
    }
    if (!before || before.view !== scene.view || (scene.selected && before.selected !== scene.selected && (scene.view === 'near' || scene.view === 'earth'))) this.#aim(scene)
    this.#on = this.#busy = true
    this.#loop.wake()
  }

  #aim(scene: Scene) {
    this.#locate()
    const { view } = scene
    if (scene.selected && this.#places.has(scene.selected)) this.#seen = scene.selected
    const body = this.#seen
    const face = (v: Vec) => { this.#yaw.to = nearest(this.#yaw.x, Math.atan2(v[0], v[2]) / RAD) }
    const goal = this.#goal(view)
    this.#slide.forEach((x, i) => { x.x = this.#target[i] - goal[i]; x.to = 0 })
    this.#out.set(view === 'earth' ? 0 : 1)
    this.#solar.set(view === 'earth' || view === 'home' ? 0 : 1)
    this.#follow = NaN
    this.#zoom.set(1)
    this.#wide.set(view === 'earth' ? 62 : 36)
    if (view === 'top') { this.#pitch.set(90); this.#yaw.to = nearest(this.#yaw.x, 0) }
    else if (view === 'side') { this.#pitch.set(27); this.#yaw.to = nearest(this.#yaw.x, -18) }
    else if (view === 'home') { this.#pitch.set(32); this.#yaw.to = nearest(this.#yaw.x, -18) }
    else if (view === 'earth') {
      const { lon, lat } = this.#seenFrom(body)
      const v = place(lon, lat, 1)
      face(times(v, -1))
      this.#pitch.set(-Math.asin(v[1]) / RAD - 3)
    } else {
      this.#pitch.set(17)
      const { at, earth } = this.#settled(body)
      if (body === 'Sun') face(times(earth, -1)) // the Earth stands behind it, out of the way
      else if (WORLDS.includes(body as World)) {
        // Beside the light, so that it is round.
        const [sun, home] = [unit(times(at, -1)), unit(minus(earth, at))]
        face(unit([sun[0] + home[0] * 0.4, 0, sun[2] + home[2] * 0.4]))
        this.#yaw.to += 46
      } else {
        // The side that the Earth sees, past the Earth and nearer to the light.
        face(unit(minus(earth, at)))
        const side = cross(unit(minus(earth, at)), unit(times(at, -1)))[1]
        this.#yaw.to += side > 0 ? 42 : -42
      }
    }
  }
  /** Where a body and the Earth stand once the Sun is in the middle, also while it is still on its way there. */
  #settled(body: Body): { at: Vec; earth: Vec } {
    const [out, solar] = [this.#out.x, this.#solar.x]
    this.#out.x = this.#solar.x = 1
    this.#locate()
    const there = { at: this.#places.get(body)!, earth: this.#places.get('Earth')! }
    this.#out.x = out
    this.#solar.x = solar
    this.#locate()
    return there
  }
  /** What the camera looks at. */
  #goal(view: View): Vec {
    return view === 'near' ? this.#places.get(this.#seen)! : view === 'earth' || view === 'home' ? this.#places.get('Earth')! : [0, 0, 0]
  }
  /** Where the zodiac shows a body. */
  #seenFrom(b: Body): { lon: number; lat: number } {
    const lat = b === 'Ketu' || b === 'Lagna' ? 0 : this.#sky![b as Real]?.lat ?? 0
    return { lon: this.#lon.get(b)!.x, lat }
  }

  /* The hand */
  #down = (e: PointerEvent) => {
    if (e.button) return
    this.canvas.setPointerCapture(e.pointerId)
    this.#hand = { x: e.clientX, y: e.clientY, far: 0 }
  }
  #move = (e: PointerEvent) => {
    const h = this.#hand
    if (!h) {
      this.canvas.style.cursor = this.#hit(e) ? 'pointer' : ''
      return
    }
    const [dx, dy] = [e.clientX - h.x, e.clientY - h.y]
    h.x = e.clientX
    h.y = e.clientY
    h.far += Math.abs(dx) + Math.abs(dy)
    if (h.far < 4) return
    const inside = this.#scene?.view === 'earth'
    const k = inside ? (this.#wide.x * this.#zoom.x) / Math.max(1, this.#height) : 0.3
    const way = inside ? -1 : 1 // from outside the hand holds the sky, on the Earth it turns the head
    this.#yaw.to -= dx * k * way
    this.#pitch.to = Math.min(90, Math.max(inside ? -88 : -60, this.#pitch.to + dy * k * way))
    this.#busy = true
    this.#loop.wake()
  }
  #up = (e: PointerEvent) => {
    const h = this.#hand
    this.#hand = null
    if (!h || h.far >= 4) return
    const body = this.#hit(e)
    this.pick(body && body !== this.#scene?.selected ? body : null)
  }
  #wheel = (e: WheelEvent) => {
    if (e.ctrlKey) return // the size of the whole program
    e.preventDefault()
    this.zoom(Math.exp(Math.sign(e.deltaY) * Math.min(100, Math.abs(e.deltaY)) * 0.0014))
  }
  zoom(by: number) {
    const view = this.#scene?.view
    this.#zoom.to = Math.min(view === 'earth' ? 1.4 : 2, Math.max(view === 'home' ? 0.06 : 0.3, this.#zoom.to * by)) // the Earth can be looked at closely
    this.#loop.wake()
  }
  /** Turns it by degrees, for the keyboard. */
  turn(yaw: number, pitch: number) {
    this.#yaw.to += yaw
    this.#pitch.to = Math.min(90, Math.max(this.#scene?.view === 'earth' ? -88 : -60, this.#pitch.to + pitch))
    this.#loop.wake()
  }
  #hit(e: MouseEvent): Body | null {
    let best: Body | null = null, near = Infinity
    for (const b of BODIES) {
      const p = this.#project(this.#places.get(b))
      if (!p) continue
      const r = Math.max(12, (this.#radius(b) / p[2]) * this.#lensPx)
      if (Math.hypot(p[0] - e.offsetX, p[1] - e.offsetY) < r && p[2] < near) [best, near] = [b, p[2]]
    }
    return best
  }

  /** A longitude that follows its goal at once, and glides after a jump. */
  #glide(key: string, to: number, jump: boolean, dt: number): number {
    let g = this.#lon.get(key)
    if (!g) this.#lon.set(key, (g = { x: to, to, off: new Spring(0, 14) }))
    if (jump) g.off.x = nearest(to, g.x) - to
    if (g.off.step(dt)) this.#gliding = true
    g.to = to
    return (g.x = to + g.off.x)
  }
  #gliding = false

  /** Puts the bodies where they are. */
  #locate(dt = 0): boolean {
    const s = this.#scene!
    // A jump of the moment, or another chart; time that only runs fast is no jump.
    const jump = Math.abs(s.ms - this.#skyAt) > 20 * 86_400_000 || this.#source !== String(s.real) + s.chart
    this.#source = String(s.real) + s.chart
    if (this.#skyAt !== s.ms) {
      this.#sky = heavens(s.ms)
      for (const w of ['Earth', ...WORLDS] as const) this.#sun.set(w, aroundSun(w, s.ms))
      this.#moonWay = moonPath(s.ms, 72)
      this.#skyAt = s.ms
    }
    this.#gliding = false
    const sky = this.#sky!, out = this.#out.x, solar = this.#solar.x
    const orbiting = (w: World | 'Earth') => { const p = this.#sun.get(w)!; return onOrbit(w, p, this.#glide(`o ${w}`, p.lon, jump, dt)) }
    const earth = times(orbiting('Earth'), solar)
    this.#places.set('Earth', earth)
    for (const b of BODIES) {
      const chart = s.spots.find((x) => x.body === b)?.longitude ?? 0
      const true_ = b === 'Ketu' ? null : sky[b as keyof typeof sky]
      const lon = this.#glide(b, s.real && true_ ? true_.lon : chart, jump, dt), lat = true_?.lat ?? 0
      const far = true_ ? squeeze(true_.au) : KETU
      this.#away.set(b, far)
      const home = place(lon, lat, far) // about the Earth
      this.#places.set(b, b === 'Sun' ? times(home, 1 - solar)
        : WORLDS.includes(b as World) ? mix(home, orbiting(b as World), solar)
        : plus(earth, times(home, 1 + ((b === 'Ketu' ? THAI_KETU : MOON) / far - 1) * out)))
    }
    return this.#gliding
  }

  get #lensPx() { return this.#height / 2 / Math.tan((this.#angle * RAD) / 2) }
  /** The opening of the lens in degrees. From the Earth, zooming is a longer lens. */
  get #angle() { return this.#wide.x * (this.#wide.x > 45 ? this.#zoom.x : 1) }

  /** On screen in CSS pixels, and how far away; nothing when it is behind the eye. */
  #project(p?: Vec): [number, number, number] | null {
    if (!p) return null
    const m = this.#camera
    const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]
    if (w < 0.05) return null
    const x = (m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w
    const y = (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w
    return [((x + 1) / 2) * this.#width, ((1 - y) / 2) * this.#height, w]
  }

  #draw(dt: number, now: number): boolean {
    const [s, gpu] = [this.#scene, this.#gpu]
    if (!s || !gpu || !this.#on || !this.#width) return false
    // The rest comes after the first picture. The card makes two pieces at a time; one is put to use in a frame.
    if (dt && this.#paintedAt) {
      const done = gpu.later.slice(0, 2).findIndex((piece) => piece())
      if (done >= 0) gpu.later.splice(done, 1)
      gpu.skins.work()
      this.canvas.dataset.left = String(gpu.later.length + gpu.skins.left) // for the end-to-end test
    }
    if (dt) this.#judge(now - this.#frameAt)
    this.#frameAt = now
    // When nothing but the light on the lines moves, half the frames do. A slow computer always has half.
    if (dt && now - this.#paintedAt < 25 && (LEVELS[this.#level].half || !this.#busy)) return true
    if (dt) dt = Math.min(0.05, (now - this.#paintedAt) / 1000)
    this.#paintedAt = now
    let busy = false
    const go = (x: Spring) => { if (x.step(dt)) busy = true; return x.x }
    const shown = go(this.#out)
    go(this.#solar)
    if (this.#locate(dt)) busy = true

    // The camera
    const { view } = s
    const aspect = this.#width / this.#height
    const body = this.#seen
    const goal = this.#goal(view)
    const target = this.#target = goal.map((x, i) => x + go(this.#slide[i])) as Vec
    // Beside a planet the eye goes round the Sun with it, and the light stays where it is.
    if (view === 'near' && body !== 'Sun') {
      const lon = this.#lon.get(`o ${WORLDS.includes(body as World) ? body : 'Earth'}`)!.x
      const by = Number.isNaN(this.#follow) ? 0 : nearest(0, lon - this.#follow)
      this.#follow = lon
      this.#yaw.x += by
      this.#yaw.to += by
    }
    const fit = Math.max(1, 1.3 / aspect)
    // As a power, so that it comes near at an even pace.
    this.#far.set(Math.log(view === 'near' ? LOOK[body].r * (body === 'Saturn' ? 9 : body === 'Uranus' ? 7.5 : 6) * Math.max(1, 1 / aspect) : view === 'earth' ? 0.02 : (view === 'top' ? 57 : 38) * fit))
    this.#lift.set(view === 'earth' ? 0 : 0.1)
    const zoom = go(this.#zoom)
    go(this.#wide)
    const far = Math.exp(go(this.#far)) * (this.#wide.x > 45 ? 1 : zoom)
    const yaw = go(this.#yaw) * RAD, pitch = go(this.#pitch) * RAD
    const right: Vec = [Math.cos(yaw), 0, -Math.sin(yaw)]
    const back: Vec = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)]
    const up = cross(back, right)
    const eye: Vec = [target[0] + back[0] * far, target[1] + back[1] * far, target[2] + back[2] * far]
    const [n, f] = [0.04, 200]
    const cot = 1 / Math.tan((this.#angle * RAD) / 2)
    const lift = go(this.#lift)
    const depth: [number, number] = [(f + n) / (n - f), (2 * f * n) / (n - f)]
    // Rows of the view, times the lens.
    const row = (v: Vec) => [v[0], v[1], v[2], -dot(v, eye)]
    const [R, U, B] = [row(right), row(up), row(back)]
    for (let i = 0; i < 4; i++) {
      this.#camera[i * 4] = (cot / aspect) * R[i]
      this.#camera[i * 4 + 1] = cot * U[i] - lift * B[i]
      this.#camera[i * 4 + 2] = depth[0] * B[i] + (i === 3 ? depth[1] : 0)
      this.#camera[i * 4 + 3] = -B[i]
    }

    // The Earth turns with the time of day. When days fly by it would only flicker.
    const day = greenwich(s.ms)
    const ahead = nearest(this.#turned.x, day)
    if (Math.abs(ahead - this.#turned.x) < 25 || !dt || now - this.#moved > 250) this.#turned.to = ahead
    if (s.ms !== this.#lastMs) { this.#lastMs = s.ms; this.#moved = now }
    if (now - this.#moved <= 250) busy = true
    go(this.#turned)

    for (const b of BODIES) {
      let c = this.#chosen.get(b)
      if (!c) this.#chosen.set(b, (c = new Spring(1, 10)))
      c.set(!s.selected || s.selected === 'Lagna' ? 0.75 : s.selected === b ? 1 : 0.16)
      go(c)
    }

    const time = still() ? 0 : (now / 1000) % 3600
    this.#behind = back
    this.#paint(gpu, { right, up, back, eye, depth, cot, aspect, lift, shown, time, far })
    this.#write(shown, view, dt)
    this.#busy = busy || !!this.#hand
    return this.#on && (busy || gpu.later.length > 0 || gpu.skins.busy || !still())
  }
  /** How large a body is drawn. From the Earth the near ones would fill the sky. */
  #radius(body: string): number {
    const { eye } = LOOK[body]
    // About the Earth, Mercury and Venus pass close by the Sun, so it is drawn smaller.
    const r = LOOK[body].r * (body === 'Sun' ? 0.4 + 0.6 * this.#solar.x : 1)
    if (body === 'Earth') return r
    const small = this.#away.get(body as Body)! * Math.sin(eye * RAD)
    return small + (r - small) * this.#out.x
  }
  /** The body to look at: the last one that was chosen. */
  #seen: Body = 'Sun'
  #busy = true
  #lastMs = NaN
  #moved = 0

  #pose(body: string, time: number): number[] {
    const T = centuries(this.#scene!.ms)
    let z: Vec, x: Vec
    if (body === 'Earth') {
      const [p, g] = [fromEquator(0, 90, T), fromEquator(this.#turned.x, 0, T)]
      z = place(p.lon, p.lat, 1)
      x = place(g.lon, g.lat, 1)
    } else {
      const pole = fromEquator(...LOOK[body].pole, 0)
      z = place(pole.lon, pole.lat, 1)
      // The Moon always shows the Earth the same side.
      const front = body === 'Moon' ? minus(this.#places.get('Earth')!, this.#places.get('Moon')!) : place(0, 0, 1)
      x = unit(minus(front, times(z, dot(front, z))))
      const a = time * LOOK[body].spin, y = cross(z, x)
      x = [0, 1, 2].map((i) => x[i] * Math.cos(a) + y[i] * Math.sin(a)) as Vec
    }
    return [...x, ...cross(z, x), ...z]
  }

  #milky = 0
  #behind: Vec = [0, 1, 0]
  #paint(gpu: Gpu, v: { right: Vec; up: Vec; back: Vec; eye: Vec; depth: [number, number]; cot: number; aspect: number; lift: number; shown: number; time: number; far: number }) {
    const { gl } = gpu
    const s = this.#scene!
    const [w, h] = [this.canvas.width, this.canvas.height]
    gl.viewport(0, 0, w, h)
    gl.clearColor(0, 0, 0, 1)
    gl.depthMask(true)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)

    // The sky behind everything
    gl.disable(gl.DEPTH_TEST)
    gl.activeTexture(gl.TEXTURE0)
    let u: Program['at']
    if (gpu.sky && gpu.milky) {
      u = gpu.sky.at
      gl.useProgram(gpu.sky.program)
      gl.bindVertexArray(gpu.none)
      gl.bindTexture(gl.TEXTURE_2D, gpu.milky)
      gl.uniform1i(u.picture, 0)
      gl.uniform3fv(u.right, v.right)
      gl.uniform3fv(u.up, v.up)
      gl.uniform3fv(u.back, v.back)
      gl.uniform3f(u.lens, v.aspect / v.cot, 1 / v.cot, v.lift)
      this.#milky = Math.min(1, this.#milky + 0.03) // it fades in
      gl.uniform1f(u.shown, (0.75 - 0.2 * v.shown) * (still() ? 1 : this.#milky))
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }

    u = gpu.star.at
    gl.useProgram(gpu.star.program)
    gl.uniformMatrix4fv(u.camera, false, this.#camera)
    gl.uniform3fv(u.eye, v.eye)
    gl.uniform3fv(u.back, v.back)
    gl.uniform1f(u.ratio, this.#ratio)
    gl.uniform1f(u.shown, v.shown)
    for (const [set, far] of [[gpu.far, 1], [gpu.figures, 0]] as const) {
      gl.uniform1f(u.far, far)
      gl.bindVertexArray(set.vao)
      gl.drawArrays(gl.POINTS, 0, set.count)
    }

    // The bodies, from far to near
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
    gl.bindVertexArray(gpu.none)
    const sun = this.#places.get('Sun')!, earth = this.#places.get('Earth')!
    const all = BODIES.map((b): [string, Vec, number] => { const at = this.#places.get(b)!; return [b, at, Math.hypot(...minus(at, v.eye))] })
    if (v.shown > 0.01) all.push(['Earth', earth, Math.hypot(...minus(earth, v.eye))])
    const [tall, wide] = [Math.hypot(1, 1 / v.cot), Math.hypot(1, v.aspect / v.cot)]
    for (const [body, at, away] of all.sort((a, b) => b[2] - a[2])) {
      const look = LOOK[body], r = this.#radius(body)
      // The glow must not reach the eye.
      const reach = Math.max(1.02, Math.min(look.reach, (away / r) * 0.8))
      // Nothing is done for what is behind the eye or beside the picture.
      const to = minus(at, v.eye), z = -dot(to, v.back), size = r * reach * 1.15
      if (z < -size || Math.abs(dot(to, v.right)) > (z * v.aspect) / v.cot + size * wide || Math.abs(dot(to, v.up) - v.lift * z / v.cot) > z / v.cot + size * tall) continue
      const pixels = (r / Math.max(z, r)) * v.cot * h * 0.5
      const skin = gpu.skins.of(look.kind), cloud = look.kind === 4 ? gpu.skins.of(CLOUD) : null
      if (pixels > 90) gpu.skins.want(look.kind, pixels, LEVELS[this.#level].skin)
      const own = (!SURFACES[look.kind] || skin) && (look.kind !== 4 || cloud) ? gpu.balls[look.kind] : undefined
      const ball = own ?? gpu.plain
      u = ball.at
      gl.useProgram(ball.program)
      if (own) {
        const pictures: [string, number, WebGLTexture | null | undefined][] = [
          ['skin', gl.TEXTURE_CUBE_MAP, skin?.skin], ['relief', gl.TEXTURE_CUBE_MAP, skin?.relief], ['clouds', gl.TEXTURE_CUBE_MAP, cloud?.skin], ['rings', gl.TEXTURE_2D, gpu.rings[look.kind]],
        ]
        pictures.forEach(([name, type, picture], i) => {
          if (!u[name]) return
          gl.activeTexture(gl.TEXTURE1 + i)
          gl.bindTexture(type, picture ?? null)
          gl.uniform1i(u[name], 1 + i)
        })
      } else {
        gl.uniform1i(u.kind, look.kind)
        gl.uniform3fv(u.ink, look.ink)
      }
      gl.uniformMatrix4fv(u.camera, false, this.#camera)
      gl.uniform3fv(u.eye, v.eye)
      gl.uniform3fv(u.right, v.right)
      gl.uniform3fv(u.back, v.back)
      gl.uniform2fv(u.depth, v.depth)
      gl.uniform1f(u.time, v.time)
      gl.uniform3fv(u.centre, at)
      gl.uniform1f(u.radius, r)
      gl.uniform1f(u.fill, 0.05 + 0.3 * smooth(70, 25, pixels))
      gl.uniform1f(u.reach, reach)
      gl.uniform1f(u.dim, body === 'Earth' ? v.shown : 1)
      // The Moon has the phase that is seen from the Earth.
      gl.uniform3fv(u.light, unit(body === 'Sun' ? v.back : body === 'Moon' ? minus(sun, earth) : minus(sun, at)))
      gl.uniformMatrix3fv(u.pose, false, this.#pose(body, v.time))
      // What is solid hides things behind it; a glow does not.
      for (const soft of own && (look.reach > 1.05 || body === 'Ketu') ? [0, 1] : [0]) {
        gl.depthMask(!soft)
        gl.uniform1i(u.soft, soft)
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      }
    }
    gl.activeTexture(gl.TEXTURE0)

    // Lines
    this.#wayLines(gpu)
    const lines = this.#lines
    lines.count = 0
    if (v.shown > 0.01) {
      // The way of the Moon about the Earth
      const near = Math.min(1, 14 / v.far)
      let last: Vec | null = null
      for (const p of this.#moonWay) {
        const at = plus(earth, place(p.lon, p.lat, MOON))
        if (last) lines.add(last, at, LOOK.Moon.ink, (s.selected && s.selected !== 'Moon' ? 0.15 : 0.2 + 0.3 * near), 1.3, 4)
        last = at
      }
    }
    for (const b of BODIES) {
      const at = this.#places.get(b)!, k = this.#chosen.get(b)!.x
      const ink = this.#pace.get(b) ?? LOOK[b].ink, own = LOOK[b].ink
      const { lon, lat } = this.#seenFrom(b)
      const mark = place(lon, lat, BAND)
      if (v.shown > 0.01) {
        // From the Earth to the body, and on to where it stands in the zodiac
        const way = unit(minus(at, earth)), on = unit(minus(mark, at)), strong = s.selected === b
        const [near, foot] = [minus(at, times(way, this.#radius(b) * 1.04)), plus(earth, times(way, LOOK.Earth.r * 1.05))]
        if (strong) lines.add(near, foot, ink, 0.2 * k * v.shown, 9, 1)
        lines.add(near, foot, ink, (strong ? 0.95 : 0.42) * k * v.shown, strong ? 2 : 1.3, 1)
        lines.add(plus(at, times(on, this.#radius(b) * 1.04)), mark, ink, (strong ? 0.75 : 0.34) * k * v.shown, 1.3, 2)
      }
      lines.add(place(lon, lat - 0.9, BAND), place(lon, lat + 0.9, BAND), own, Math.min(1, 1.3 * k), 5)
      if (Math.abs(lat) > 1) lines.add(mark, place(lon, 0, BAND), own, 0.5 * k, 1)
    }
    if (s.lagna !== null) {
      const red: Vec = [1, 0.27, 0.23]
      const way = place(s.lagna, 0, 1)
      const [end, start] = [times(way, BAND), earth], to = unit(minus(end, start))
      lines.add(end, plus(start, times(to, LOOK.Earth.r)), red, 0.9 * v.shown, 2, 1)
      lines.add(place(s.lagna, -HALF, BAND), place(s.lagna, HALF, BAND), red, 1, 3)
    }

    gl.depthMask(false)
    u = gpu.pane.at
    gl.useProgram(gpu.pane.program)
    gl.uniformMatrix4fv(u.camera, false, this.#camera)
    gl.uniform3fv(u.back, v.back)
    gl.uniform1f(u.shown, v.shown)
    gl.uniform1f(u.chosen, this.#sign)
    gl.bindVertexArray(gpu.panes.vao)
    gl.drawArrays(gl.TRIANGLES, 0, gpu.panes.count)

    u = gpu.line.at
    gl.useProgram(gpu.line.program)
    gl.uniformMatrix4fv(u.camera, false, this.#camera)
    gl.uniform3fv(u.eye, v.eye)
    gl.uniform3fv(u.back, v.back)
    gl.uniform2f(u.size, w, h)
    gl.uniform1f(u.ratio, this.#ratio)
    gl.uniform1f(u.shown, v.shown)
    gl.uniform1f(u.time, v.time)
    const solar = this.#solar.x, about = v.shown * (1 - solar)
    if (about > 0.01) this.#loopLines(gpu)
    for (const [set, seen] of [[gpu.still, v.shown], [gpu.orbits, solar], [gpu.ways, solar], [gpu.loops, about]] as const) if (set.count && (set !== gpu.loops || about > 0.01)) {
      gl.uniform1f(u.shown, seen)
      gl.bindVertexArray(set.vao)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, set.count)
    }
    gl.uniform1f(u.shown, v.shown)
    gl.bindVertexArray(gpu.moving.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, gpu.moving.buffer)
    gl.bufferData(gl.ARRAY_BUFFER, lines.used, gl.DYNAMIC_DRAW)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, lines.count)
  }

  /** The colour of the pace of each planet today. */
  #pace = new Map<Body, Vec>()
  /** The orbits, and the ways of the planets on them with the colours of their pace. Made again only when they change. */
  #wayLines({ gl, orbits, ways }: Gpu) {
    const s = this.#scene!
    // Orbits turn by a hair in ten years.
    load(gl, orbits, String(Math.round(s.ms / (3650 * 86_400_000))), (lines) => {
      for (const w of ['Earth', ...WORLDS] as const) {
        const points = orbit(w, s.ms, 240).map((p) => onOrbit(w, p))
        for (let i = 1; i < points.length; i++) lines.add(points[i - 1], points[i], w === 'Earth' ? LOOK.Earth.ink : PACES.usual.ink, w === 'Earth' ? 0.5 : 0.2, w === 'Earth' ? 1.8 : 1.2, 4)
      }
    })
    load(gl, ways, this.#wayKey, (lines) => {
      for (const w of WORLDS) {
        const way = this.#ways.get(w)!, strong = s.selected === w
        const quiet = s.selected && !strong ? 0.32 : 1
        const points = way.about(s.ms, SPAN[w])
        const first = Math.round(points[0].t / way.step) % 720
        const at = points.map((p) => onOrbit(w, p.sun))
        this.#pace.set(w, PACES[this.#paceAt(w, points[Math.round((points.length - 1) / 2)])].ink)
        for (let i = 1; i < points.length; i++) {
          const { ink } = PACES[this.#paceAt(w, points[i])]
          const age = Math.abs(points[i].t - s.ms) / (SPAN[w] * 86_400_000)
          const alpha = (1 - 0.75 * age * age) * quiet * (points[i].t < s.ms ? 0.55 : 0.95)
          const [from, to] = [(first + i - 1) / 40, (first + i) / 40]
          if (strong) lines.add(at[i - 1], at[i], ink, alpha * 0.2, 9, 4)
          lines.add(at[i - 1], at[i], ink, alpha, strong ? 3 : 2.5, 5, from, to)
        }
        if (!strong) continue
        // The way it seems to take on the sky: there it slows down, turns back and makes a loop.
        const seen = way.about(s.ms, LOOP[w])
        const from0 = Math.round(seen[0].t / way.step) % 720
        for (let i = 1; i < seen.length; i++) {
          const [a, b] = [seen[i - 1].sky, seen[i].sky]
          const { ink } = PACES[this.#paceAt(w, seen[i])]
          const age = Math.abs(seen[i].t - s.ms) / (LOOP[w] * 86_400_000)
          const alpha = 1 - 0.8 * age * age
          const [p, q] = [place(this.#lonAt(w, seen[i - 1]), a.lat, BAND * 0.992), place(this.#lonAt(w, seen[i]), b.lat, BAND * 0.992)]
          lines.add(p, q, ink, alpha * 0.2, 9)
          lines.add(p, q, ink, alpha, 2.8, 1, (from0 + i - 1) / 40, (from0 + i) / 40)
        }
      }
    })
  }

  /** Says when the ways must be made again. */
  get #wayKey() {
    const s = this.#scene!
    return `${WORLDS.map((w) => Math.floor(s.ms / this.#ways.get(w)!.step)).join(' ')} ${s.selected} ${s.real ? 'real' : `${s.almanac.version} ${Math.round(s.ms / 86_400_000)}`}`
  }
  /** The pace of a planet, and its longitude from the Earth, in the sky that is shown. */
  #paceAt(w: World, p: Point): Pace { const s = this.#scene!; return s.real ? p.pace : s.almanac.at(w, p.t)?.pace ?? 'usual' }
  #lonAt(w: World, p: Point): number { const s = this.#scene!; return s.real ? p.sky.lon : s.almanac.at(w, p.t)?.lon ?? p.sky.lon }

  /** The ways about the Earth: a circle for the Sun, and loops for the planets where they turn back. */
  #loopLines({ gl, loops }: Gpu) {
    const s = this.#scene!
    load(gl, loops, this.#wayKey, (lines) => {
      const sun = orbit('Earth', s.ms, 240).map((p) => place(p.lon + 180, -p.lat, squeeze(p.au)))
      for (let i = 1; i < sun.length; i++) lines.add(sun[i - 1], sun[i], LOOK.Sun.ink, s.selected && s.selected !== 'Sun' ? 0.25 : 0.55, 1.6, 4)
      for (const w of WORLDS) {
        const way = this.#ways.get(w)!, strong = s.selected === w
        const points = way.about(s.ms, LOOP[w])
        const first = Math.round(points[0].t / way.step) % 720
        const at = points.map((p) => place(this.#lonAt(w, p), p.sky.lat, squeeze(p.sky.au)))
        for (let i = 1; i < points.length; i++) {
          const age = Math.abs(points[i].t - s.ms) / (LOOP[w] * 86_400_000)
          const alpha = Math.max(0, 1 - age * age) * (s.selected && !strong ? 0.25 : 0.9)
          lines.add(at[i - 1], at[i], PACES[this.#paceAt(w, points[i])].ink, alpha, strong ? 3 : 2, 5, (first + i - 1) / 40, (first + i) / 40)
        }
      }
    })
  }

  /** The sign of the chosen body, -1 when there is none. */
  get #sign() {
    const s = this.#scene!
    const lon = s.selected === 'Lagna' ? s.lagna : s.selected && this.#lon.get(s.selected)?.to
    return lon === null || lon === undefined ? -1 : Math.floor((((lon % 360) + 360) % 360) / 30)
  }
  /** Moves the labels. Those that would lie on each other step aside. */
  #write(shown: number, view: View, dt: number) {
    const s = this.#scene!
    const chosen = this.#sign
    this.#signs.forEach((node, i) => {
      // Above the zodiac at the far side and on it at the near one, clear of the planets. From the Earth, under it.
      const over = smooth(0.1, -0.25, dot(place(i * 30 + 15, 0, 1), this.#behind))
      const at = place(i * 30 + 15, (-HALF - 3.2) * (1 - shown) + over * shown * (HALF + 2.8), BAND)
      const flat = place(i * 30 + 15, 0, BAND * 1.075)
      const top = smooth(55, 80, this.#pitch.x) * shown
      const p = this.#project([0, 1, 2].map((k) => at[k] + (flat[k] - at[k]) * top) as Vec)
      node.style.visibility = p ? '' : 'hidden'
      node.classList.toggle('on', i === chosen)
      if (p) node.style.transform = `translate(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px) translate(-50%, -50%)`
    })
    const out: { m: Mark; x: number; y: number; z: number; r: number; dy: number }[] = []
    for (const m of this.#marks) {
      const at = m.body === 'Lagna' ? (s.lagna === null ? undefined : place(s.lagna, HALF + 1, BAND)) : this.#places.get(m.body)
      const p = this.#project(at)
      const inside = p && p[0] > -40 && p[0] < this.#width + 40 && p[1] > -60 && p[1] < this.#height + 60
      m.node.style.visibility = inside ? '' : 'hidden'
      if (!p || !inside) continue
      if (!m.w || view !== 'near') { m.w = m.node.offsetWidth; m.h = m.node.offsetHeight }
      const r = m.body === 'Lagna' ? 0 : (this.#radius(m.body) / p[2]) * this.#lensPx
      out.push({ m, x: p[0], y: p[1] - Math.min(r, this.#height * 0.36) - m.h / 2 - 3, z: p[2], r, dy: 0 })
    }
    const mark = this.#earthMark
    if (mark) {
      const p = this.#project(this.#places.get('Earth'))
      mark.style.visibility = p && shown > 0.5 ? '' : 'hidden'
      if (p) mark.style.transform = `translate(${p[0].toFixed(1)}px, ${(p[1] + (LOOK.Earth.r / p[2]) * this.#lensPx + 9).toFixed(1)}px) translate(-50%, -50%)`
    }
    out.sort((a, b) => a.y - b.y || a.x - b.x)
    for (let round = 0; round < 6; round++) {
      for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
        const [a, b] = [out[i], out[j]]
        const over = (a.m.h + b.m.h) / 2 - (b.y + b.dy - a.y - a.dy)
        if (over <= 0 || Math.abs(a.x - b.x) > (a.m.w + b.m.w) / 2) continue
        a.dy -= over / 2
        b.dy += over / 2
      }
    }
    for (const o of out) {
      o.m.dy += (o.dy - o.m.dy) * (dt && !still() ? 1 - Math.exp(-dt * 12) : 1)
      o.m.node.style.transform = `translate(${o.x.toFixed(1)}px, ${(o.y + o.m.dy).toFixed(1)}px) translate(-50%, -50%)`
      o.m.node.style.zIndex = String(1000 - Math.round(o.z * 10))
    }
  }
}
