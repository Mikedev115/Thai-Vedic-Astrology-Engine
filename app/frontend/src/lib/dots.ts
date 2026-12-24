// Draws the points of the map on the graphics card. Their places are sent once; a frame is
// only a few numbers, so that tens of thousands of points glide as easily as a hundred.
import { LEVELS, type Land } from './lattice'

export interface Frame {
  /** Size of the canvas in CSS pixels, and device pixels in one of them. */
  width: number
  height: number
  density: number
  /** The point of the map at the pixel cx, cy, and pixels in a degree. */
  x: number
  y: number
  cx: number
  cy: number
  zoom: number
  /** Radius of a point, and how much each finer grid is there, 0 to 1. */
  size: number
  shown: number[]
  /** They appear like a wave from here; born is in seconds. */
  from: [x: number, y: number]
  born: number
  /** How bright each province is, in the order of the lands. */
  glow: Float32Array
  ink: string
}

export const WAVE = { delay: 0.085, rise: 0.35 }

const vertex = (count: number) => `
precision highp float;
attribute vec2 place;
attribute vec2 kind;
uniform vec2 half_, middle, eye, from;
uniform float zoom, size, density, born;
uniform vec3 shown;
uniform float glow[${count}];
varying float alpha, radius, side;
void main() {
  float there = kind.y < 0.5 ? shown.x : kind.y < 1.5 ? shown.y : shown.z;
  float wave = clamp((born - distance(place, from) * ${WAVE.delay}) / ${WAVE.rise}, 0.0, 1.0);
  radius = size * there * wave * density;
  alpha = radius < 0.05 ? 0.0 : glow[int(kind.x + 0.5)];
  side = 2.0 * radius + 2.0;
  vec2 at = middle + vec2(place.x - eye.x, eye.y - place.y) * zoom;
  gl_Position = alpha > 0.0 ? vec4(at.x / half_.x - 1.0, 1.0 - at.y / half_.y, 0.0, 1.0) : vec4(2.0, 2.0, 0.0, 1.0);
  gl_PointSize = side;
}`
const fragment = `
precision highp float;
uniform vec3 ink;
varying float alpha, radius, side;
void main() {
  float a = alpha * clamp(radius + 0.5 - distance(gl_PointCoord, vec2(0.5)) * side, 0.0, 1.0);
  gl_FragColor = vec4(ink * a, a);
}`

export class Dots {
  /** The graphics card has let go of the picture; somebody else has to draw. */
  lost = false
  #gl: WebGLRenderingContext
  #program: WebGLProgram | null = null
  #at = new Map<string, WebGLUniformLocation | null>()
  /** How many points there are up to each grid. */
  #until: number[] = []
  #onlost = () => (this.lost = true)

  private constructor(gl: WebGLRenderingContext) {
    this.#gl = gl
    gl.canvas.addEventListener('webglcontextlost', this.#onlost)
  }

  /** Null where the computer cannot do it. */
  static on(canvas: HTMLCanvasElement): Dots | null {
    const gl = canvas.getContext('webgl', { antialias: false, depth: false, stencil: false, powerPreference: 'low-power' })
    return gl && new Dots(gl)
  }

  load(lands: Land[]) {
    const gl = this.#gl
    if (this.#program) gl.deleteProgram(this.#program)
    this.#at.clear()
    const program = (this.#program = gl.createProgram()!)
    for (const [type, text] of [[gl.VERTEX_SHADER, vertex(lands.length)], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, text)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return void (this.lost = true)
    gl.useProgram(program)

    const all = new Float32Array(lands.reduce((sum, l) => sum + l.dots.reduce((n, d) => n + d.length, 0), 0) * 2)
    let n = 0
    this.#until = []
    for (let level = 0; level < LEVELS; level++) {
      lands.forEach((land, i) => {
        const list = land.dots[level]
        for (let k = 0; k < list.length; k += 2) {
          all[n++] = list[k]
          all[n++] = list[k + 1]
          all[n++] = i
          all[n++] = level
        }
      })
      this.#until.push(n / 4)
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, all, gl.STATIC_DRAW)
    for (const [name, offset] of [['place', 0], ['kind', 8]] as const) {
      const at = gl.getAttribLocation(program, name)
      gl.enableVertexAttribArray(at)
      gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 16, offset)
    }
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  }

  #uniform(name: string) {
    if (!this.#at.has(name)) this.#at.set(name, this.#gl.getUniformLocation(this.#program!, name))
    return this.#at.get(name)!
  }

  draw(f: Frame) {
    const gl = this.#gl
    const d = f.density
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.uniform2f(this.#uniform('half_'), (f.width * d) / 2, (f.height * d) / 2)
    gl.uniform2f(this.#uniform('middle'), f.cx * d, f.cy * d)
    gl.uniform2f(this.#uniform('eye'), f.x, f.y)
    gl.uniform2f(this.#uniform('from'), ...f.from)
    gl.uniform1f(this.#uniform('zoom'), f.zoom * d)
    gl.uniform1f(this.#uniform('size'), f.size)
    gl.uniform1f(this.#uniform('density'), d)
    gl.uniform1f(this.#uniform('born'), f.born)
    gl.uniform3f(this.#uniform('shown'), f.shown[0], f.shown[1], f.shown[2])
    gl.uniform1fv(this.#uniform('glow'), f.glow)
    const ink = parseInt(f.ink.trim().slice(1), 16)
    gl.uniform3f(this.#uniform('ink'), (ink >> 16) / 255, ((ink >> 8) & 255) / 255, (ink & 255) / 255)
    gl.drawArrays(gl.POINTS, 0, this.#until[f.shown.findLastIndex((v) => v > 0)])
  }

  /** At once, because a browser keeps only a few of these. */
  free() {
    this.#gl.canvas.removeEventListener('webglcontextlost', this.#onlost)
    this.#gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}
