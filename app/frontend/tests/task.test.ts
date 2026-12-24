import { expect, it } from 'vitest'
import { EXPORT_CANCELLED } from '../src/lib/api'
import { Job, Task } from '../src/lib/task.svelte'

const later = <T>() => {
  let give!: (v: T) => void, fail!: (e: unknown) => void
  const answer = new Promise<T>((a, b) => { give = a; fail = b })
  return { give, fail, answer }
}

it('drops the last value when a new request fails, unless told to keep it', async () => {
  for (const keep of [false, true]) {
    const t = new Task<number>({ keep })
    await t.run(async () => 1)
    await t.run(async () => { throw 'ไม่สำเร็จ' })
    expect([t.value, t.error, t.busy]).toEqual([keep ? 1 : null, 'ไม่สำเร็จ', false])
  }
})

it('ignores the answer and the failure of an overtaken request', async () => {
  const t = new Task<number>()
  const [slow, bad] = [later<number>(), later<number>()]
  const runs = [t.run(() => slow.answer), t.run(() => bad.answer), t.run(async () => 3)]
  bad.fail('ช้า')
  slow.give(1)
  expect(await Promise.all(runs)).toEqual([undefined, undefined, 3])
  expect([t.value, t.error]).toEqual([3, ''])
})

it('runs one job at a time, stops it once, and says when that failed', async () => {
  let stops = 0
  const job = new Job<number>(async () => { if (++stops === 1) throw 'หยุดไม่ได้' })
  const work = later<number>()
  const first = job.run(() => work.answer)
  expect(await job.run(async () => 2)).toBeUndefined()
  await job.stop()
  expect([job.stopError, job.stopping]).toEqual(['หยุดไม่ได้', false])
  void job.stop()
  await job.stop()
  expect([stops, job.stopping]).toEqual([2, true])
  work.fail(EXPORT_CANCELLED)
  await first
  expect([job.cancelled, job.error, job.busy]).toEqual([true, '', false])
})

it('drops a job without a trace', async () => {
  let stops = 0
  const job = new Job<number>(async () => { stops++ })
  const work = later<number>()
  const run = job.run(() => work.answer)
  job.drop()
  work.fail(EXPORT_CANCELLED)
  await run
  expect([stops, job.cancelled, job.busy, job.value]).toEqual([1, false, false, null])
})
