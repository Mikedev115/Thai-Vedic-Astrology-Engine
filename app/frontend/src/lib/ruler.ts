// Draws the timeline under the dial and takes the hand that moves it.
import { Loop, Spring } from './motion'
import type { Sky } from './sky.svelte'
import { MONTHS_SHORT, buddhist, clockAt, momentNear, offsetAt, pad2, step, type Unit } from './time'
import type { Names, TransitEvent } from './types'

const HOUR = 3_600_000
const DAY = 24 * HOUR
/** Pixels for each day. */
const SIZE: Record<Unit, number> = { day: 480, month: 17, year: 1.5 }
/** Where the ticks stand. Above them are two rows of numerals, under them the dates. */
const BASE = 52
/** Bodies that would bury the others when a year is as wide as the window. */
const FAST = ['Moon', 'Sun', 'Mercury', 'Venus']

interface Hit { x: number; y: number; event: TransitEvent }

export class Ruler {
  #ink: CanvasRenderingContext2D
  #width = 0
  #hits: Hit[] = []
  #day = new Spring(SIZE.month, 9)
  #loop = new Loop((dt) => { const more = this.#day.step(dt); this.#paint(); return more })
  #size: ResizeObserver
  #held: { x: number; start: number; at: number; speed: number; far: number } | null = null
  #colour = { ink: '', mute: '', line: '', edge: '' }
  #moon = false

  constructor(private canvas: HTMLCanvasElement, private sky: Sky, private names: Names, private tip: (e: TransitEvent) => string) {
    this.#ink = canvas.getContext('2d')!
    this.#size = new ResizeObserver(() => {
      const d = devicePixelRatio || 1
      this.#width = canvas.clientWidth
      canvas.width = Math.round(this.#width * d)
      canvas.height = Math.round(canvas.clientHeight * d)
      this.#ink.setTransform(d, 0, 0, d, 0, 0)
      this.#paint()
    })
    this.#size.observe(canvas)
    canvas.addEventListener('pointerdown', this.#down)
    canvas.addEventListener('pointermove', this.#move)
    canvas.addEventListener('pointerup', this.#up)
    canvas.addEventListener('pointercancel', () => { if (this.#held) { this.#held = null; sky.release() } })
    canvas.addEventListener('wheel', this.#wheel, { passive: false })
  }

  stop() {
    this.#loop.stop()
    this.#size.disconnect()
  }

  /** The moment, the unit, the events or the colours have changed. */
  show(moon: boolean) {
    this.#moon = moon
    this.#day.set(SIZE[this.sky.unit])
    const style = getComputedStyle(this.canvas)
    for (const name of ['ink', 'mute', 'line', 'edge'] as const) this.#colour[name] = style.getPropertyValue(`--${name}`).trim()
    this.#loop.wake()
  }

  #hit(e: MouseEvent) { return this.#hits.find((h) => Math.hypot(h.x - e.offsetX, h.y - e.offsetY) < 12)?.event }

  #down = (e: PointerEvent) => {
    if (e.button) return
    this.canvas.setPointerCapture(e.pointerId)
    this.sky.hold()
    this.#held = { x: e.clientX, start: e.clientX, at: e.timeStamp, speed: 0, far: 0 }
  }
  #move = (e: PointerEvent) => {
    const h = this.#held
    if (!h) {
      const event = this.#hit(e)
      this.canvas.title = event ? this.tip(event) : ''
      this.canvas.style.cursor = event ? 'pointer' : ''
      return
    }
    const [dx, dt] = [e.clientX - h.x, Math.max(1, e.timeStamp - h.at)]
    h.x = e.clientX
    h.at = e.timeStamp
    h.far = Math.max(h.far, Math.abs(e.clientX - h.start))
    if (h.far < 4) return
    const ms = (-dx / this.#day.x) * DAY
    h.speed = h.speed * 0.6 + ((0.4 * ms) / dt) * 1000
    this.sky.drag(ms)
  }
  #up = (e: PointerEvent) => {
    const h = this.#held
    if (!h) return
    this.#held = null
    if (h.far >= 4) return this.sky.release(e.timeStamp - h.at < 60 ? h.speed : 0)
    this.sky.release()
    const event = this.#hit(e)
    const ms = event ? Date.parse(event.time) : this.sky.t + ((e.offsetX - this.#width / 2) / this.#day.x) * DAY
    this.sky.goTo(ms)
  }
  #wheel = (e: WheelEvent) => {
    if (e.ctrlKey) return // the size of the page
    e.preventDefault()
    this.sky.push(((e.deltaY + e.deltaX) * 4.2 * DAY) / this.#day.x)
  }

  #paint() {
    const [c, width, size, { t, zone, unit }] = [this.#ink, this.#width, this.#day.x, this.sky]
    if (!width) return
    const middle = width / 2
    const x = (ms: number) => middle + ((ms - t) / DAY) * size
    const [from, to] = [t - (middle / size) * DAY, t + (middle / size) * DAY]
    const { ink, mute, line, edge } = this.#colour
    c.clearRect(0, 0, width, this.canvas.clientHeight)
    c.textAlign = 'center'
    c.lineWidth = 1
    c.font = '500 12px Inter, "Noto Sans Thai"'
    const tick = (at: number, height: number, colour: string) => {
      c.strokeStyle = colour
      c.beginPath()
      c.moveTo(Math.round(at) + 0.5, BASE - height)
      c.lineTo(Math.round(at) + 0.5, BASE)
      c.stroke()
    }
    /** Fades out at both ends. */
    const fade = (at: number) => { c.globalAlpha = Math.max(0, Math.min(1, Math.min(at, width - at) / 50)) }
    const label = (text: string | number, at: number, strong = false) => {
      fade(at)
      c.fillStyle = strong ? ink : mute
      c.fillText(String(text), at, BASE + 15)
      c.globalAlpha = 1
    }

    if (size > 90) {
      const every = size > 300 ? 3 : 6
      const shift = offsetAt(from, zone) * 1000
      for (let ms = Math.floor((from + shift) / HOUR) * HOUR - shift; ms <= to; ms += HOUR) {
        const { hour, day, month } = clockAt(ms, zone)
        if (!hour) { tick(x(ms), 12, ink); label(`${day} ${MONTHS_SHORT[month - 1]}`, x(ms), true) } else {
          tick(x(ms), hour % every ? 4 : 8, hour % every ? line : edge)
          if (!(hour % every)) label(`${pad2(hour)}:00`, x(ms))
        }
      }
    } else if (size > 5) {
      for (let day = { ...clockAt(from, zone), hour: 0, minute: 0 }, ms = 0; (ms = momentNear(day, zone).getTime()) <= to; day = step(day, 'day', 1)) {
        const five = day.day % 5 === 0 && day.day < 30
        if (day.day === 1) { tick(x(ms), 12, ink); label(`${MONTHS_SHORT[day.month - 1]} ${buddhist(day.year)}`, x(ms), true) } else {
          tick(x(ms), five ? 7 : 4, five ? edge : line)
          if (five && size > 12) label(day.day, x(ms))
        }
      }
    } else {
      for (let m = { ...clockAt(from, zone), day: 1, hour: 0, minute: 0 }, ms = 0; (ms = momentNear(m, zone).getTime()) <= to; m = step(m, 'month', 1)) {
        if (m.month === 1) { tick(x(ms), 12, ink); label(buddhist(m.year), x(ms), true) } else {
          tick(x(ms), 4, line)
          if (size > 1.1 && m.month % 3 === 1) label(MONTHS_SHORT[m.month - 1], x(ms))
        }
      }
    }

    // What happens in the sky stands on the timeline itself.
    this.#hits = []
    c.font = '700 21px "Noto Sans Thai"'
    let [last, low] = [-99, false]
    for (const e of this.sky.events(from, to)) {
      if (unit === 'year' ? FAST.includes(e.body) : e.body === 'Moon' && !this.#moon) continue
      const at = x(Date.parse(e.time))
      const near = at - last < 17
      const crossed = near && low // its line would run through the numeral below
      low = near && !low
      last = at
      const y = low ? 31 : 13.5
      fade(at)
      if (!low && !crossed) {
        c.strokeStyle = line
        c.beginPath()
        c.moveTo(at, 23)
        c.lineTo(at, BASE - 13)
        c.stroke()
      }
      c.fillStyle = e.kind === 'ingress' ? ink : mute
      c.fillText(this.names.numerals[e.body], at, y + 5.5)
      this.#hits.push({ x: at, y, event: e })
    }
    c.globalAlpha = 1

    c.fillStyle = ink
    c.fillRect(middle - 1, 0, 2, BASE + 2)
    c.beginPath()
    c.arc(middle, BASE + 2, 3.5, 0, 7)
    c.fill()
  }
}
