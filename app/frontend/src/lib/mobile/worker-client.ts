// Worker clients for the two jobs: Scan runs alone in a worker that can be
// terminated to cancel (as app/service.go cancels by context), and the Sky calls
// queue in a second worker so that a scan never blocks them.
import { CANCELLED } from '../api'
import type { ScanRequest, ScanResult } from '../types'
import { engineUrls } from './wasm'

export interface WorkerLike {
  postMessage(message: unknown): void
  terminate(): void
  onmessage: ((event: MessageEvent) => void) | null
  onerror: ((event: ErrorEvent) => void) | null
}

type Reply = { id: number; ok: boolean; value?: unknown; error?: string }
type Progress = { event: 'scan:progress'; id: number; done: number }
type Message = Reply | Progress

const BUSY = 'กำลังค้นหาอยู่ กรุณารอให้เสร็จหรือกดยกเลิกก่อน'
const DIED = 'ตัวคำนวณในเครื่องหยุดทำงาน กรุณาลองใหม่อีกครั้ง'
const GENERAL = 'เกิดข้อผิดพลาดในโปรแกรม กรุณาลองใหม่อีกครั้ง'

function spawnWorker(): WorkerLike {
  // Vite sees this literal form and bundles worker.ts beside the page; classic, for importScripts.
  return new Worker(new URL('./worker.ts', import.meta.url), { type: 'classic' }) as unknown as WorkerLike
}

const listeners = new Set<(done: number) => void>()

/** Listens to scan:progress, wherever the scan runs. */
export function onScanProgress(fn: (done: number) => void): () => void {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

function report(done: number) {
  for (const fn of listeners) fn(done)
}

export class ScanWorker {
  #spawn: () => WorkerLike
  #worker: WorkerLike | undefined
  #next = 1
  #running: { id: number; resolve: (value: ScanResult) => void; reject: (error: Error) => void } | null = null

  constructor(spawn: () => WorkerLike = spawnWorker) {
    this.#spawn = spawn
  }

  /** One scan at a time, as in app/service.go. */
  call(req: ScanRequest): Promise<ScanResult> {
    if (this.#running) return Promise.reject(new Error(BUSY))
    const worker = this.#worker ?? this.#open()
    const id = this.#next++
    return new Promise<ScanResult>((resolve, reject) => {
      this.#running = { id, resolve, reject }
      worker.postMessage({ id, method: 'Scan', args: [req] })
    })
  }

  /** Terminates the worker of the running scan; its promise fails with CANCELLED. */
  cancel(): void {
    const running = this.#running
    if (!running) return
    this.#running = null
    this.#drop()
    running.reject(new Error(CANCELLED))
  }

  #open(): WorkerLike {
    const worker = this.#spawn()
    worker.onmessage = (event: MessageEvent) => this.#receive(worker, event.data as Message)
    worker.onerror = () => this.#fail(worker)
    const { exec, wasm } = engineUrls()
    worker.postMessage({ type: 'init', execUrl: exec, wasmUrl: wasm })
    this.#worker = worker
    return worker
  }

  #drop(): void {
    const worker = this.#worker
    this.#worker = undefined
    if (!worker) return
    worker.onmessage = null
    worker.onerror = null
    worker.terminate()
  }

  #fail(worker: WorkerLike): void {
    if (this.#worker !== worker) return
    this.#drop()
    const running = this.#running
    if (!running) return
    this.#running = null
    running.reject(new Error(DIED))
  }

  #receive(worker: WorkerLike, msg: Message): void {
    if (this.#worker !== worker) return
    if ('event' in msg) {
      if (msg.event === 'scan:progress' && msg.id === this.#running?.id) report(msg.done)
      return
    }
    const running = this.#running
    if (!running || msg.id !== running.id) return
    this.#running = null
    if (msg.ok) running.resolve(msg.value as ScanResult)
    else running.reject(new Error(msg.error || GENERAL))
  }
}

export class CalcWorker {
  #spawn: () => WorkerLike
  #worker: WorkerLike | undefined
  #next = 1
  #pending = new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void }>()
  #queue: Promise<unknown> = Promise.resolve()

  constructor(spawn: () => WorkerLike = spawnWorker) {
    this.#spawn = spawn
  }

  /** One call at a time, in the order they were asked. */
  call<T>(method: string, ...args: unknown[]): Promise<T> {
    const run = () => new Promise<T>((resolve, reject) => {
      const worker = this.#worker ?? this.#open()
      const id = this.#next++
      this.#pending.set(id, { resolve: resolve as (value: unknown) => void, reject })
      worker.postMessage({ id, method, args })
    })
    const result = this.#queue.then(run, run)
    this.#queue = result.catch(() => {})
    return result
  }

  #open(): WorkerLike {
    const worker = this.#spawn()
    worker.onmessage = (event: MessageEvent) => this.#receive(worker, event.data as Message)
    worker.onerror = () => this.#fail(worker)
    const { exec, wasm } = engineUrls()
    worker.postMessage({ type: 'init', execUrl: exec, wasmUrl: wasm })
    this.#worker = worker
    return worker
  }

  #drop(): void {
    const worker = this.#worker
    this.#worker = undefined
    if (!worker) return
    worker.onmessage = null
    worker.onerror = null
    worker.terminate()
  }

  #fail(worker: WorkerLike): void {
    if (this.#worker !== worker) return
    this.#drop()
    const waiting = [...this.#pending.values()]
    this.#pending.clear()
    for (const at of waiting) at.reject(new Error(DIED))
  }

  #receive(worker: WorkerLike, msg: Message): void {
    if (this.#worker !== worker || 'event' in msg) return
    const at = this.#pending.get(msg.id)
    if (!at) return
    this.#pending.delete(msg.id)
    if (msg.ok) at.resolve(msg.value)
    else at.reject(new Error(msg.error || GENERAL))
  }
}

/** The two workers of the app; each starts when it is first used. */
export const scanner = new ScanWorker()
export const calculator = new CalcWorker()
