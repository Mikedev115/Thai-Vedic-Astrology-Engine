import { api, onProgress } from './api'
import { Job } from './task.svelte'
import { clockAt, dayEnd, dayStart, step, type Clock, type Unit } from './time'
import { PLANETS, type BirthData, type Body, type ScanResult } from './types'

/** A request without a birth reads the sky alone. */
const NOBODY: BirthData = { id: 0, name: '', year: 0, month: 0, day: 0, hour: 0, minute: 0, lat: 0, lon: 0, place: '', timezone: '' }
/** How many events the list grows by. */
const MORE = 200

/** The search for events over a longer time. It lives outside its panel, so that it goes on while something else is on screen. */
export class Search {
  from = $state.raw<Clock | null>(null)
  to = $state.raw<Clock | null>(null)
  // The Moon changes sign every two days and would bury the rest.
  bodies = $state<Body[]>(PLANETS.filter((b) => b !== 'Moon'))
  scan = new Job<ScanResult>(() => api.CancelScan())
  /** 0 to 1. */
  done = $state(0)
  shown = $state(MORE)
  /** The timezone the results are told in. */
  zone = $state('')
  #owner: string | undefined

  /** Results of another birth must not stay, but saving and renaming change nothing. */
  meet(key: string, zone: string) {
    if (key === this.#owner) return
    this.#owner = key
    this.scan.drop()
    if (this.from) return
    const today = clockAt(Date.now(), zone)
    this.from = { ...today, hour: 0, minute: 0 }
    this.span('year', 1)
  }

  span(unit: Unit, by: number) {
    this.to = { ...step(this.from!, unit, by), hour: 23, minute: 59 }
  }

  wrong(zone: string): string {
    if (!this.from || !this.to) return ''
    return !this.bodies.length ? 'เลือกดาวอย่างน้อยหนึ่งดวง'
      : dayEnd(this.to, zone) <= dayStart(this.from, zone) ? 'วันสิ้นสุดต้องอยู่หลังวันเริ่ม' : ''
  }

  async run(natal: BirthData | null, zone: string) {
    if (this.scan.busy || !this.from || !this.to || this.wrong(zone)) return
    this.done = 0
    this.shown = MORE
    this.zone = zone
    const request = {
      natal: natal ?? NOBODY, from: dayStart(this.from, zone).toISOString(), to: dayEnd(this.to, zone).toISOString(),
      bodies: PLANETS.filter((b) => this.bodies.includes(b)),
    }
    // Not the highest so far: the last word of a stopped scan can arrive late.
    const quiet = onProgress('scan:progress', (d) => (this.done = d))
    await this.scan.run(() => api.Scan(request))
    quiet()
  }

  more() { this.shown += MORE }
}
