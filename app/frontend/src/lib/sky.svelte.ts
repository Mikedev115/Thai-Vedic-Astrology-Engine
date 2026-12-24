// The sky on the transit screen: one moment, the way to other moments, and what
// happens around it. It needs nobody's chart.
//
// There is one time and nobody keeps a copy of it. `t` is the moment that is drawn:
// the dial, the timeline and the table. `goal` is the moment that was chosen: the
// date on the button and on the wheels, and the list of what comes next. They
// differ only while the sky glides there.
import { api, messageOf } from './api'
import { birthKey } from './birth'
import { Loop, still } from './motion'
import { FIRST, LAST, Path, inside, spotOf, type Level, type Spot } from './path'
import { Task } from './task.svelte'
import { BANGKOK, clockAt, isClock, momentNear, offsetAt, step, type Clock, type Unit } from './time'
import type { BirthData, Transit, TransitEvent } from './types'

const DAY = 86_400_000
const MINUTE = 60_000
const thisMinute = () => Math.floor(Date.now() / MINUTE) * MINUTE

/** How far a second of playing goes. */
const SPEED: Record<Unit, number> = { day: DAY / 8, month: DAY * 4, year: DAY * 45 }
/** The wheels of the date may turn on for so long before the sky follows. */
const PAUSE = 160
const LEVEL: Record<Unit, Level> = { day: 0, month: 1, year: 2 }

export class Sky {
  /** The moment that is drawn, UTC. */
  t = $state(thisMinute())
  /** It follows the clock of the computer. */
  live = $state(true)
  playing = $state(false)
  unit = $state<Unit>('month')
  spots = $state.raw<Spot[]>([])
  /** The answer of Go for one moment: marks, houses and aspects. */
  reading = new Task<Transit>()
  /** Whose houses it is read on. */
  person = $state.raw<BirthData | null>(null)
  moving = $state(false)

  /** Events by CE year; undefined while they are not known. */
  #years = $state.raw<Record<number, TransitEvent[]>>({})
  #asked = new Set<number>()
  eventsError = $state('')

  #path = new Path((from, minutes, count) => api.SkyPath(from, minutes, count), () => this.#place())
  /** The way to a chosen moment; start can lie ahead. */
  #tween = $state.raw<{ from: number; to: number; start: number; ms: number } | null>(null)
  #fling = 0
  #late = 0
  #timer: ReturnType<typeof setTimeout> | undefined
  #loop = new Loop((dt, now) => this.#frame(dt, now))
  #watch: ReturnType<typeof setInterval> | undefined

  get zone() { return this.person?.timezone ?? BANGKOK }
  /** The chosen moment: where it is going, or where it is. */
  get goal() { return this.#tween?.to ?? this.t }
  /** The chosen moment on the clock of the person. */
  get clock(): Clock { return clockAt(this.goal, this.zone) }
  /** The reading is that of the moment that is drawn. */
  get #exact() { return !!this.reading.value && Date.parse(this.reading.value.moment) === this.t }
  /** The reading belongs to the moment and the person on screen, and nothing moves. */
  get settled() { return !this.moving && !this.#tween && !this.reading.busy && this.#exact }

  /** Starts to follow the time of day. */
  start() {
    clearInterval(this.#watch)
    this.#watch = setInterval(() => {
      if (this.live && !this.#tween && this.t !== thisMinute()) this.#jump(thisMinute())
    }, 5000)
    this.#place()
    this.read()
  }

  /** Reads the same moment on the houses of another person, or of nobody. */
  follow(person: BirthData | null) {
    const before = this.person
    const same = person && this.person && birthKey(person) === birthKey(this.person)
    this.person = person
    if (same || person === before) return
    this.reading.reset()
    this.read()
  }

  read = () => {
    clearTimeout(this.#timer)
    this.#timer = undefined
    this.#late = performance.now()
    const [person, at] = [this.person, new Date(this.t).toISOString()]
    void this.reading.run(() => (person ? api.TransitAt(person, at) : api.SkyAt(at))).then(() => this.#place())
  }

  /** The nearest whole minute on the clock of the person. Old local times are not whole minutes from UTC. */
  #align(ms: number) {
    const shift = offsetAt(ms, this.zone) * 1000
    return inside(Math.round((ms + shift) / MINUTE) * MINUTE - shift)
  }

  #jump(ms: number) {
    this.t = inside(ms)
    this.#place()
    this.read()
  }

  /** Puts the planets where they are at this moment. The exact answer comes before the one in between. */
  #place() {
    if (this.#exact) {
      this.spots = this.reading.value!.placements.map((p) => spotOf(p.body, (p.sign - 1) * 30 + Math.min(p.degreeInSign, 29.9999)))
      return
    }
    const far = this.#tween && Math.abs(this.#tween.to - this.#tween.from) > 60 * DAY
    const spots = this.#path.at(this.t, far ? 2 : LEVEL[this.unit])
    if (spots) this.spots = spots
  }

  #frame(dt: number, now: number): boolean {
    let t = this.t
    if (this.#tween) {
      const { from, to, start, ms } = this.#tween
      const p = now < start ? 0 : still() ? 1 : Math.min(1, (now - start) / ms)
      const eased = p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2
      t = p < 1 ? from + (to - from) * eased : to
      if (p >= 1) this.#tween = null
    } else if (this.playing) {
      t += SPEED[this.unit] * dt
      if (t >= LAST) this.playing = false
    } else if (this.#fling) {
      t += this.#fling * dt
      this.#fling *= Math.exp(-dt * 5)
      if (Math.abs(this.#fling) < SPEED[this.unit] / 40) this.#fling = 0
    }
    const more = !!this.#tween || this.playing || !!this.#fling
    this.t = more || this.#held ? inside(t) : this.#align(t)
    this.moving = more || this.#held
    this.#place()
    if (!this.moving) this.read()
    else if (now - this.#late > 160 && !this.reading.busy && !this.#exact) this.read() // the marks follow at their own pace
    return more
  }

  /** Glides to a moment, after a wait in milliseconds. It is the goal at once. */
  goTo(ms: number, { live = false, wait = 0 } = {}) {
    this.live = live
    this.playing = false
    this.#fling = 0
    const to = this.#align(ms)
    this.#tween = { from: this.t, to, start: performance.now() + wait, ms: Math.min(1100, 380 + (Math.abs(to - this.t) / DAY) * 3) }
    this.#loop.wake()
  }
  goToClock(c: Clock, wait = 0) { this.goTo(momentNear(c, this.zone).getTime(), { wait }) }
  /** A date from the wheels, which are often still turning. */
  pick(c: Clock) { this.goToClock(c, PAUSE) }
  now() { this.goTo(thisMinute(), { live: true }) }

  canStep(by: number) {
    const c = step(this.clock, this.unit, by)
    if (!isClock(c)) return false
    const ms = momentNear(c, this.zone).getTime()
    return ms >= FIRST && ms <= LAST
  }
  step(by: number) {
    if (this.canStep(by)) this.goToClock(step(this.clock, this.unit, by))
  }

  play(on = !this.playing) {
    this.#tween = null
    this.#fling = 0
    this.playing = on
    if (on) this.live = false
    this.#loop.wake()
  }

  /* The hand on the timeline. */
  #held = false
  hold() {
    this.playing = false
    this.#tween = null
    this.#fling = 0
    this.#held = true
  }
  drag(ms: number) {
    this.live = false
    this.t = inside(this.t + ms)
    this.#loop.wake()
  }
  /** speed is in milliseconds of the sky for each second. */
  release(speed = 0) {
    this.#held = false
    this.#fling = still() ? 0 : speed
    this.#loop.wake()
  }
  push(speed: number) {
    this.playing = false
    this.#tween = null
    this.live = false
    this.#fling += speed
    this.#loop.wake()
  }

  /** The known events of a period; asks for the years that are missing. */
  events(from: number, to: number): TransitEvent[] {
    const known = this.#years
    const [a, b] = [new Date(inside(from)).getUTCFullYear(), new Date(inside(to)).getUTCFullYear()]
    const out: TransitEvent[] = []
    for (let y = a; y <= b; y++) {
      if (!known[y]) this.#ask(y)
      else for (const e of known[y]) {
        const t = Date.parse(e.time)
        if (t >= from && t <= to) out.push(e)
      }
    }
    return out
  }
  knows(from: number, to: number) {
    for (let y = new Date(inside(from)).getUTCFullYear(); y <= new Date(inside(to)).getUTCFullYear(); y++) if (!this.#years[y]) return false
    return true
  }
  #ask(year: number) {
    if (this.#asked.has(year)) return
    this.#asked.add(year)
    const from = new Date(inside(Date.UTC(year, 0, 1))), to = new Date(inside(Date.UTC(year + 1, 0, 1) - MINUTE))
    // An answer does not take back the error of another year: that one is still missing until the retry.
    api.SkyEvents(from.toISOString(), to.toISOString()).then((list) => {
      this.#years = { ...this.#years, [year]: list ?? [] }
    }, (e) => (this.eventsError = messageOf(e)))
  }
  retryEvents() {
    this.eventsError = ''
    for (const y of this.#asked) if (!this.#years[y]) this.#asked.delete(y)
    this.#years = { ...this.#years }
  }
}
