import { CANCELLED, EXPORT_CANCELLED, messageOf } from './api'

/**
 * One kind of request. When answers arrive out of order only the newest request
 * counts. The last good value stays on screen while a new one is on its way, and
 * goes when that one fails, because it answers another question. With keep it stays.
 */
export class Task<T> {
  value = $state.raw<T | null>(null)
  error = $state('')
  busy = $state(false)
  /** The newest request was stopped by the user. */
  cancelled = $state(false)
  #latest = 0
  #keep: boolean

  constructor({ keep = false } = {}) {
    this.#keep = keep
  }

  /** Resolves to the value, or to undefined when it failed, was cancelled or was overtaken. */
  async run(work: () => Promise<T>): Promise<T | undefined> {
    const mine = ++this.#latest
    this.busy = true
    this.error = ''
    this.cancelled = false
    try {
      const value = await work()
      if (mine !== this.#latest) return undefined
      this.value = value
      return value
    } catch (e) {
      if (mine !== this.#latest) return undefined
      const text = messageOf(e)
      if (text === CANCELLED || text === EXPORT_CANCELLED) this.cancelled = true
      else this.error = text
      if (!this.#keep) this.value = null
      return undefined
    } finally {
      if (mine === this.#latest) this.busy = false
    }
  }

  /** Forgets everything, including an answer that is still on its way. */
  reset() {
    this.#latest++
    this.value = null
    this.error = ''
    this.busy = this.cancelled = false
  }
}

/** Long work that can be stopped. It starts without the result of the last one. */
export class Job<T> extends Task<T> {
  stopping = $state(false)
  /** Why it could not be stopped. */
  stopError = $state('')
  #cancel: () => Promise<void>

  constructor(cancel: () => Promise<void>) {
    super()
    this.#cancel = cancel
  }

  override async run(work: () => Promise<T>): Promise<T | undefined> {
    if (this.busy) return undefined // a double click starts one
    this.value = null
    this.stopping = false
    this.stopError = ''
    return super.run(work)
  }

  async stop() {
    if (!this.busy || this.stopping) return
    this.stopping = true
    this.stopError = ''
    try {
      await this.#cancel()
    } catch (e) {
      this.stopping = false
      this.stopError = messageOf(e)
    }
  }

  /** Stops the work and forgets it: nobody waits for the answer any more. */
  drop() {
    if (this.busy) void this.stop()
    this.reset()
  }
}
