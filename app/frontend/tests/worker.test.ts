import { expect, it } from 'vitest'
import { CANCELLED } from '../src/lib/api'
import type { ScanRequest } from '../src/lib/types'
import { CalcWorker, ScanWorker, onScanProgress, type WorkerLike } from '../src/lib/mobile/worker-client'

class FakeWorker implements WorkerLike {
  onmessage: ((event: MessageEvent) => void) | null = null
  onerror: ((event: ErrorEvent) => void) | null = null
  sent: Record<string, unknown>[] = []
  terminated = false

  postMessage(message: unknown) {
    this.sent.push(message as Record<string, unknown>)
  }

  terminate() {
    this.terminated = true
  }

  reply(message: unknown) {
    this.onmessage?.({ data: message } as MessageEvent)
  }

  fail() {
    this.onerror?.({ message: 'boom' } as ErrorEvent)
  }
}

const request: ScanRequest = {
  natal: {
    id: 1, name: 'ก', year: 1992, month: 7, day: 25, hour: 23, minute: 20,
    lat: 7.2, lon: 100.6, place: 'สงขลา', timezone: 'Asia/Bangkok',
  },
  from: '2026-12-24T00:00:00.000Z', to: '2027-03-24T00:00:00.000Z', bodies: ['Sun'],
}

it('scan: one at a time, progress, cancel terminates and the next call starts a new worker', async () => {
  const workers: FakeWorker[] = []
  const scanner = new ScanWorker(() => {
    const worker = new FakeWorker()
    workers.push(worker)
    return worker
  })
  const first = scanner.call(request)
  expect(workers).toHaveLength(1)
  expect(workers[0].sent[0]).toMatchObject({ type: 'init' })
  expect(workers[0].sent[1]).toMatchObject({ method: 'Scan', args: [request] })
  const id = workers[0].sent[1].id as number

  const seen: number[] = []
  const stop = onScanProgress((done) => seen.push(done))
  workers[0].reply({ event: 'scan:progress', id, done: 0.5 })
  expect(seen).toEqual([0.5])
  stop()
  workers[0].reply({ event: 'scan:progress', id, done: 0.75 })
  expect(seen).toEqual([0.5])

  await expect(scanner.call(request)).rejects.toThrow('กำลังค้นหาอยู่ กรุณารอให้เสร็จหรือกดยกเลิกก่อน')
  expect(workers).toHaveLength(1)

  const cancelled = first.then(() => null, (error: Error) => error)
  scanner.cancel()
  expect(workers[0].terminated).toBe(true)
  expect((await cancelled)?.message).toBe(CANCELLED)

  const second = scanner.call(request)
  expect(workers).toHaveLength(2)
  const next = workers[1].sent[1].id as number
  workers[1].reply({ id: next, ok: true, value: { events: null } })
  expect(await second).toEqual({ events: null })

  const third = scanner.call(request)
  const bad = workers[1].sent[2].id as number
  workers[1].reply({ id: bad, ok: false, error: 'วันสิ้นสุดต้องอยู่หลังวันเริ่มต้น' })
  await expect(third).rejects.toThrow('วันสิ้นสุดต้องอยู่หลังวันเริ่มต้น')
  expect(workers[1].terminated).toBe(false)
})

it('scan: a worker that dies rejects the running scan and is replaced when asked', async () => {
  const workers: FakeWorker[] = []
  const scanner = new ScanWorker(() => {
    const worker = new FakeWorker()
    workers.push(worker)
    return worker
  })
  const running = scanner.call(request)
  workers[0].fail()
  await expect(running).rejects.toThrow('ตัวคำนวณในเครื่องหยุดทำงาน กรุณาลองใหม่อีกครั้ง')
  expect(workers[0].terminated).toBe(true)
  const again = scanner.call(request)
  expect(workers).toHaveLength(2)
  const id = workers[1].sent[1].id as number
  workers[1].reply({ id, ok: true, value: { events: [] } })
  expect(await again).toEqual({ events: [] })
})

it('calc: queued calls share one worker and run in order', async () => {
  const workers: FakeWorker[] = []
  const calc = new CalcWorker(() => {
    const worker = new FakeWorker()
    workers.push(worker)
    return worker
  })
  const one = calc.call('SkyPath', '2026-01-01T00:00:00Z', 60, 2)
  const two = calc.call('SkyEvents', 'a', 'b')
  await Promise.resolve()
  expect(workers).toHaveLength(1)
  expect(workers[0].sent).toHaveLength(2) // init and the first call; the second waits
  const first = workers[0].sent[1]
  expect(first).toMatchObject({ method: 'SkyPath', args: ['2026-01-01T00:00:00Z', 60, 2] })
  workers[0].reply({ id: first.id, ok: true, value: [[1]] })
  expect(await one).toEqual([[1]])
  await new Promise((done) => setTimeout(done, 0))
  expect(workers[0].sent).toHaveLength(3)
  expect(workers[0].sent[2]).toMatchObject({ method: 'SkyEvents', args: ['a', 'b'] })
  workers[0].reply({ id: workers[0].sent[2].id, ok: true, value: [] })
  expect(await two).toEqual([])
})
