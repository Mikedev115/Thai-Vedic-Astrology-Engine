import { api } from './api'
import { Task } from './task.svelte'
import { personName } from './text'
import type { BirthData, CompareView } from './types'

export type Side = 0 | 1
type Two<T> = readonly [T, T]

/** The two people of the comparison. Saved ones follow their saved chart. */
export class Pair {
  people = $state.raw<Two<BirthData | null>>([null, null])
  /** Names of chosen people who were deleted since. */
  gone = $state.raw<Two<string>>(['', ''])
  result = new Task<CompareView>()

  choose(side: Side, person: BirthData | null) {
    this.gone = side ? [this.gone[0], ''] : ['', this.gone[1]]
    this.#set(side ? [this.people[0], person] : [person, this.people[1]])
  }

  swap() {
    this.gone = [this.gone[1], this.gone[0]]
    this.#set([this.people[1], this.people[0]])
  }

  compare() {
    const [a, b] = this.people
    if (a && b) void this.result.run(() => api.Compare(a, b))
    else this.result.reset()
  }

  #set(people: Two<BirthData | null>) {
    this.people = people
    this.compare()
  }

  /** A saved chart was changed, or deleted when now is null. */
  changed(id: number, now: BirthData | null) {
    const hit = this.people.map((p) => p?.id === id)
    if (!hit.includes(true)) return
    const [a, b] = this.people
    if (!now) this.gone = [hit[0] ? personName(a!) : this.gone[0], hit[1] ? personName(b!) : this.gone[1]]
    this.#set([hit[0] ? now : a, hit[1] ? now : b])
  }

  /** The library is a new one: its ids will mean other people. */
  unlink() {
    const [a, b] = this.people.map((p) => p && { ...p, id: 0 })
    this.people = [a, b]
  }
}
