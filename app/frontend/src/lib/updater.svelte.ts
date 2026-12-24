import { CANCELLED, api, messageOf, onProgress } from './api'
import { Job, Task } from './task.svelte'
import type { UpdateInfo } from './types'

/** The version of the program, and the way to a newer one. Nothing is downloaded before run. */
export class Updater {
  version = $state('')
  /** A newer version, for the sign in the header. */
  found = $state('')
  /** The dialog is open. */
  shown = $state(false)

  check = new Task<UpdateInfo>()
  job = new Job<true>(() => api.CancelUpdate())
  /** Of the download, 0 to 1. */
  done = $state(0)
  installing = $state(false)

  /** From the first press until the program has closed. */
  get locked() { return this.job.busy || !!this.job.value }

  /** Shows the version, and looks for a newer one when the start is over. */
  async start(wait = 3000) {
    if (this.version) return
    try {
      this.version = await api.AppVersion()
      await new Promise((done) => setTimeout(done, wait))
      const found = await api.KnownUpdate()
      if (!this.check.value) this.found = found
    } catch {
      // Nobody asked for this check; Go has written it to the log.
    }
  }

  show() {
    if (this.shown) return
    this.job.reset()
    this.shown = true
    void this.look()
  }

  close() {
    if (this.locked) return
    this.shown = false
    this.check.reset()
  }

  async look() {
    const info = await this.check.run(() => api.CheckUpdate())
    if (info) this.found = info.version
    return info
  }

  /** Downloads and installs the version on screen. Then the program closes. */
  async run() {
    if (this.locked) return
    this.done = 0
    const off = onProgress('update:progress', (done) => (this.done = done))
    await this.job.run(async () => {
      await api.DownloadUpdate()
      if (this.job.stopping) throw CANCELLED // pressed in the last moment
      this.installing = true
      await api.InstallUpdate()
      return true
    })
    off()
    this.installing = false
  }

  /** The release may have changed since, so it is looked up again. Another version needs another yes. */
  async retry() {
    const before = this.check.value?.version
    this.job.reset()
    const now = await this.look()
    if (this.shown && now && !now.manual && now.version === before) await this.run()
  }

  async openPage() {
    this.job.reset()
    try {
      await api.OpenDownloadPage()
    } catch (e) {
      this.job.error = messageOf(e)
    }
  }
}
