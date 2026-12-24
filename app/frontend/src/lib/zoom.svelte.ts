import { setWindowZoom } from './api'

/** In percent. */
export const levels = [70, 80, 90, 100, 110, 125, 150, 175, 200]

/** A notch of a mouse wheel is about 100; a touchpad sends many small parts of it. */
const notch = 100

function remembered(): number {
  try {
    const n = Number(localStorage.getItem('zoom'))
    return levels.includes(n) ? n : 100
  } catch {
    return 100
  }
}

/** The size of the whole page. */
class Zoom {
  percent = $state(remembered())
  smallest = $derived(this.percent === levels[0])
  largest = $derived(this.percent === levels.at(-1))
  #turned = 0

  constructor() {
    if (this.percent !== 100) setWindowZoom(this.percent / 100)
  }

  set(percent: number) {
    if (percent === this.percent) return
    this.percent = percent
    try {
      localStorage.setItem('zoom', String(percent))
    } catch {
      // Without storage the size lasts until the window closes.
    }
    setWindowZoom(percent / 100)
  }

  /** One level up (1) or down (-1). */
  step(by: 1 | -1) {
    this.set(levels[levels.indexOf(this.percent) + by] ?? this.percent)
  }

  /** Ctrl with + - 0. The codes name places on the keyboard, because a Thai layout has other characters there. */
  key = (e: KeyboardEvent) => {
    if (!e.ctrlKey || e.altKey || e.metaKey) return
    if (e.code === 'Equal' || e.code === 'NumpadAdd') this.step(1)
    else if (e.code === 'Minus' || e.code === 'NumpadSubtract') this.step(-1)
    else if (e.code === 'Digit0' || e.code === 'Numpad0') this.set(100)
    else return
    e.preventDefault()
  }

  /** Ctrl with the wheel, and two fingers on a touchpad. */
  wheel = (e: WheelEvent) => {
    if (!e.ctrlKey) return
    e.preventDefault() // or WebView2 would enlarge the picture of the page
    if (Math.sign(e.deltaY) !== Math.sign(this.#turned)) this.#turned = 0
    this.#turned += e.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? e.deltaY : e.deltaY * 34
    if (Math.abs(this.#turned) < notch) return
    this.step(this.#turned < 0 ? 1 : -1)
    this.#turned = 0
  }
}

export const zoom = new Zoom()
