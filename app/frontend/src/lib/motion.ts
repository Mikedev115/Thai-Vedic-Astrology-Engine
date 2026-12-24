// Movement on the canvas and in the SVG drawings. CSS moves everything else.

const calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null
/** Windows is set to show no animations: things jump to where they belong. */
export const still = () => !!calm?.matches

/** A number that glides to its goal and never overshoots. */
export class Spring {
  x: number
  to: number
  readonly rate: number

  constructor(x: number, rate = 11) {
    this.x = this.to = x
    this.rate = rate
  }

  set(to: number, now = false) {
    this.to = to
    if (now) this.x = to
  }

  /** Moves on by dt seconds. True while it is still on its way. */
  step(dt: number): boolean {
    const left = this.to - this.x
    if (Math.abs(left) < 0.0008 || still()) {
      this.x = this.to
      return false
    }
    this.x += left * (1 - Math.exp(-dt * this.rate))
    return true
  }
}

/** Draws frame after frame as long as something moves, and rests otherwise. */
export class Loop {
  #frame = 0
  #last = 0
  #draw: (dt: number, now: number) => boolean

  /** draw returns whether it wants another frame. */
  constructor(draw: (dt: number, now: number) => boolean) {
    this.#draw = draw
  }

  wake = () => {
    if (this.#frame) return
    this.#last = performance.now()
    this.#frame = requestAnimationFrame(this.#run)
  }

  stop() {
    cancelAnimationFrame(this.#frame)
    this.#frame = 0
  }

  #run = (now: number) => {
    this.#frame = 0
    const dt = Math.min(0.05, Math.max(0, now - this.#last) / 1000)
    this.#last = now
    if (this.#draw(dt, now) && !this.#frame) this.#frame = requestAnimationFrame(this.#run)
  }
}

/** The same angle as goal, but written so that x reaches it the short way round. */
export const nearest = (x: number, goal: number) => x + ((((goal - x) % 360) + 540) % 360) - 180
