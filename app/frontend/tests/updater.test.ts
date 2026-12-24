import { beforeEach, expect, it } from 'vitest'
import { connect } from '../src/lib/api'
import { app } from '../src/lib/app.svelte'
import { Updater } from '../src/lib/updater.svelte'
import type { BirthData, ChartView, UpdateInfo } from '../src/lib/types'

const offer: UpdateInfo = { current: '2.0.0', version: '2.1.0', notes: '', size: 9, manual: '' }
let calls: string[]
let go: Record<string, () => Promise<unknown>>

/** Stands in for the window of Wails. */
beforeEach(async () => {
  calls = []
  go = {
    AppVersion: async () => '2.0.0', KnownUpdate: async () => '2.1.0', CheckUpdate: async () => offer,
    DownloadUpdate: async () => {}, InstallUpdate: async () => {}, CancelUpdate: async () => {}, OpenDownloadPage: async () => {},
  }
  const App = Object.fromEntries(Object.keys(go).map((name) => [name, () => { calls.push(name); return go[name]() }]))
  Object.assign(globalThis, { go: { main: { App } } })
  await connect()
})

it('checks quietly after the start and downloads nothing', async () => {
  const u = new Updater()
  await u.start(0)
  await u.start(0) // the start was tried again
  expect([u.version, u.found, u.shown, calls]).toEqual(['2.0.0', '2.1.0', false, ['AppVersion', 'KnownUpdate']])

  go.KnownUpdate = async () => { throw 'ไม่สำเร็จ' }
  const other = new Updater()
  await other.start(0)
  expect([other.version, other.found, other.check.error]).toEqual(['2.0.0', '', ''])
})

it('downloads, installs, and stays locked until the program closes', async () => {
  const u = new Updater()
  u.show()
  await expect.poll(() => u.check.value).toEqual(offer)
  expect([calls, u.locked]).toEqual([['CheckUpdate'], false])
  await Promise.all([u.run(), u.run()]) // a double click
  expect(calls).toEqual(['CheckUpdate', 'DownloadUpdate', 'InstallUpdate'])
  u.close()
  expect([u.shown, u.locked]).toEqual([true, true])
})

it('installs nothing when it was cancelled in the last moment', async () => {
  const u = new Updater()
  u.show()
  let finish!: () => void
  go.DownloadUpdate = () => new Promise<void>((done) => (finish = done))
  const run = u.run()
  await expect.poll(() => calls).toContain('DownloadUpdate')
  await u.job.stop()
  finish()
  await run
  expect([calls.includes('InstallUpdate'), u.job.cancelled, u.job.error, u.locked]).toEqual([false, true, '', false])
  u.close()
  expect(u.shown).toBe(false)
})

it('looks again before it tries again, and asks again for another version', async () => {
  const u = new Updater()
  u.show()
  await expect.poll(() => u.check.value).toEqual(offer)
  go.InstallUpdate = async () => { throw 'ติดตั้งไม่สำเร็จ' }
  await u.run()
  expect([u.job.error, u.locked, u.installing]).toEqual(['ติดตั้งไม่สำเร็จ', false, false])
  await u.retry()
  expect(calls.filter((c) => c === 'DownloadUpdate').length).toBe(2)
  go.CheckUpdate = async () => ({ ...offer, version: '2.2.0' })
  await u.retry()
  expect([calls.filter((c) => c === 'DownloadUpdate').length, u.job.error, u.found]).toEqual([2, '', '2.2.0'])
})

it('knows what is not saved', () => {
  const b: BirthData = {
    id: 1, name: 'ตัวอย่าง', year: 1992, month: 7, day: 5, hour: 8, minute: 20, lat: 18.79, lon: 98.985, place: 'เมืองเชียงใหม่', timezone: 'Asia/Bangkok',
  }
  expect(app.unsaved).toBe(false)
  app.natal.value = { who: 0, view: { chart: { birth: b } } as ChartView, stored: null }
  expect(app.unsaved).toBe(true) // calculated, not saved
  app.natal.value = { ...app.natal.value, stored: { ...b, hour: 9 } }
  expect(app.unsaved).toBe(true) // changed since
  app.natal.value = { ...app.natal.value, stored: b }
  expect(app.unsaved).toBe(false)
  app.pair.people = [b, { ...b, id: 0 }]
  expect(app.unsaved).toBe(true) // typed for a comparison
  app.pair.people = [b, null]

  app.startNew()
  app.closeSheet()
  expect(app.unsaved).toBe(false) // nothing was filled in
  app.startNew()
  app.sheet!.form.name = 'ยังไม่เสร็จ'
  app.closeSheet()
  expect(app.unsaved).toBe(true)
  app.startNew()
  expect(app.sheet!.form.name).toBe('ยังไม่เสร็จ') // and it is still there
})
