import { api } from './api'
import { Job } from './task.svelte'
import type { ExportRequest, ExportResult } from './types'

export type Exportable = Omit<ExportRequest, 'format' | 'options'>

/** The one export of the program. It lives outside its dialog, so its outcome is never lost. */
export class Exporter {
  what = $state.raw<Exportable | null>(null)
  job = new Job<ExportResult>(() => api.CancelExport())

  open(what: Exportable) {
    if (this.job.busy) return
    this.job.reset()
    this.what = what
  }

  close() {
    if (!this.job.busy) this.what = null
  }
}
