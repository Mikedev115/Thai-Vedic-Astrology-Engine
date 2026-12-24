// Paints the surfaces of surfaces.ts into cube maps, a tile in a frame, so that no
// frame waits. Every body has a small one at once; one that is large on screen
// gets a sharper one, and the oldest sharp ones go again.
import { CLOUD, SURFACES, dicePicture } from './surfaces'

export interface Skin { size: number; skin: WebGLTexture; relief: WebGLTexture | null }
interface Job { kind: number; size: number; tile: number; made: Skin | null }
/** A program that may still be in the making; null while it is. */
export type Soon = () => { program: WebGLProgram; at: Record<string, WebGLUniformLocation | null> } | null

const SMALL = 256
const TILE = 256
/** How many bodies may be sharp at once. A sharp one takes up to 64 MB. */
const SHARP = 3

export class Skins {
  #small = new Map<number, Skin>()
  #sharp = new Map<number, Skin>() // the last one was wanted last
  #jobs: Job[] = []
  #buffer: WebGLFramebuffer
  #dice: WebGLTexture
  #fine: { TEXTURE_MAX_ANISOTROPY_EXT: number } | null

  constructor(private gl: WebGL2RenderingContext, private programs: Map<number, Soon>, private land: WebGLTexture, private none: WebGLVertexArrayObject) {
    this.#buffer = gl.createFramebuffer()!
    this.#dice = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_3D, this.#dice)
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, 32, 32, 32, 0, gl.RGBA, gl.UNSIGNED_BYTE, dicePicture())
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    this.#fine = gl.getExtension('EXT_texture_filter_anisotropic')
  }

  get busy() { return this.#jobs.length > 0 }
  get left() { return this.#jobs.length }

  /** The best picture of a surface there is. */
  of(kind: number): Skin | null { return this.#sharp.get(kind) ?? this.#small.get(kind) ?? null }

  /** Asks for the first picture of a surface. */
  first(kind: number) { this.#jobs.push({ kind, size: SMALL, tile: 0, made: null }) }

  /** Asks for a sharper one where the body is this many pixels large, up to a limit. */
  want(kind: number, radius: number, limit: number) {
    const have = this.of(kind)
    if (!have || !SURFACES[kind]) return
    const need = radius * 2
    const size = need > SMALL * 2.4 ? 1024 : need > SMALL * 1.15 ? 512 : SMALL
    if (this.#sharp.has(kind)) { const s = this.#sharp.get(kind)!; this.#sharp.delete(kind); this.#sharp.set(kind, s) }
    if (Math.min(size, limit) <= have.size || this.#jobs.some((j) => j.kind === kind)) return
    for (const k of kind === 4 ? [4, CLOUD] : [kind]) this.#jobs.push({ kind: k, size: Math.min(size, limit), tile: 0, made: null })
  }

  /** Paints one tile. The caller sets up its own state afterwards. */
  work() {
    const job = this.#jobs[0]
    if (!job) return
    const { gl } = this
    const ready = this.programs.get(job.kind)!()
    if (!ready) { // the card still makes this program; another may be ready
      this.#jobs.push(this.#jobs.shift()!)
      return
    }
    const { program, at } = ready
    job.made ??= { size: job.size, skin: this.#cube(job.size, job.kind === CLOUD), relief: SURFACES[job.kind].relief ? this.#cube(job.size) : null }
    const { skin, relief } = job.made
    const row = Math.ceil(job.size / TILE), one = 6 * row * row
    const part = Math.floor(job.tile / one), face = Math.floor(job.tile / (row * row)) % 6, tile = job.tile % (row * row)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.#buffer)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + face, part ? relief : skin, 0)
    gl.viewport(0, 0, job.size, job.size)
    gl.enable(gl.SCISSOR_TEST)
    gl.scissor((tile % row) * TILE, Math.floor(tile / row) * TILE, TILE, TILE)
    gl.disable(gl.DEPTH_TEST)
    gl.disable(gl.BLEND)
    gl.useProgram(program)
    gl.bindVertexArray(this.none)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_3D, this.#dice)
    gl.uniform1i(at.dice, 1)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.land)
    gl.uniform1i(at.land, 0)
    gl.uniform1i(at.face, face)
    gl.uniform1i(at.part, part)
    gl.uniform1f(at.texel, 2 / job.size)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.disable(gl.SCISSOR_TEST)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    if (++job.tile < one * (relief ? 2 : 1)) return
    for (const t of [skin, relief]) if (t) {
      gl.bindTexture(gl.TEXTURE_CUBE_MAP, t)
      gl.generateMipmap(gl.TEXTURE_CUBE_MAP)
    }
    this.#jobs.shift()
    this.#keep(job.kind, job.made)
  }

  #keep(kind: number, skin: Skin) {
    if (skin.size === SMALL) { this.#small.set(kind, skin); return }
    this.#drop(kind)
    this.#sharp.set(kind, skin)
    const planets = [...this.#sharp.keys()].filter((k) => k !== CLOUD)
    if (planets.length > SHARP) {
      this.#drop(planets[0])
      if (planets[0] === 4) this.#drop(CLOUD)
    }
  }
  #drop(kind: number) {
    const old = this.#sharp.get(kind)
    if (!old) return
    this.gl.deleteTexture(old.skin)
    this.gl.deleteTexture(old.relief)
    this.#sharp.delete(kind)
  }

  #cube(size: number, thin = false): WebGLTexture {
    const { gl } = this
    const t = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, t)
    gl.texStorage2D(gl.TEXTURE_CUBE_MAP, Math.log2(size) + 1, thin ? gl.R8 : gl.RGBA8, size, size)
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    if (this.#fine) gl.texParameteri(gl.TEXTURE_CUBE_MAP, this.#fine.TEXTURE_MAX_ANISOTROPY_EXT, 4)
    return t
  }
}
