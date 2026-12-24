import { api } from './api'
import { Task } from './task.svelte'
import type { BirthData, NameCheck } from './types'

/** What is laid out on the Taksa screen: the age, and the name that is checked. */
export class TaksaDesk {
  /** The running age, or 0 for the table of the birth itself. */
  age = $state(0)
  name = $state('')
  check = new Task<NameCheck>()
  #birth: BirthData | null = null
  #key = ''
  #timer: ReturnType<typeof setTimeout> | undefined

  /** A new person starts with the own name. A renamed one keeps what was typed, unless that is still the old name. */
  meet(key: string, birth: BirthData | null) {
    if (!birth) return
    const fresh = key !== this.#key
    const own = this.name === (this.#birth?.name ?? '')
    if (!fresh && birth === this.#birth) return
    this.#key = key
    this.#birth = birth
    if (fresh) {
      this.age = 0
      this.check.reset()
    }
    if (!fresh && !own) return
    this.name = birth.name
    this.look()
  }

  type(name: string) {
    this.name = name
    clearTimeout(this.#timer)
    this.#timer = setTimeout(() => this.look(), 180)
  }

  look() {
    clearTimeout(this.#timer)
    const [text, birth] = [this.name.trim(), this.#birth]
    if (!text || !birth) this.check.reset()
    else void this.check.run(() => api.CheckName(text, birth))
  }
}
