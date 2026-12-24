import { beforeEach, expect, it, vi } from 'vitest'

let sent: string[]
const stored = new Map<string, string>()

beforeEach(() => {
  sent = []
  stored.clear()
  vi.resetModules()
  vi.stubGlobal('chrome', { webview: { postMessage: (text: string) => sent.push(text) } })
  vi.stubGlobal('localStorage', { getItem: (k: string) => stored.get(k) ?? null, setItem: (k: string, v: string) => stored.set(k, v) })
  vi.stubGlobal('WheelEvent', { DOM_DELTA_PIXEL: 0 })
})
const load = async () => (await import('../src/lib/zoom.svelte')).zoom
const wheel = (deltaY: number) => ({ ctrlKey: true, deltaY, deltaMode: 0, preventDefault() {} }) as WheelEvent

it('tells the window and stops at both ends', async () => {
  const zoom = await load()
  expect([zoom.percent, sent]).toEqual([100, []])
  zoom.step(1)
  expect([zoom.percent, sent, stored.get('zoom')]).toEqual([110, ['aetox:zoom:1.1'], '110'])
  for (let i = 0; i < 20; i++) zoom.step(1)
  expect([zoom.percent, zoom.largest, sent.length]).toEqual([200, true, 5])
  for (let i = 0; i < 20; i++) zoom.step(-1)
  expect([zoom.percent, zoom.smallest]).toEqual([70, true])
})

it('starts with the size of last time, and with 100 for nonsense', async () => {
  stored.set('zoom', '150')
  expect([(await load()).percent, sent]).toEqual([150, ['aetox:zoom:1.5']])
  vi.resetModules()
  stored.set('zoom', '9999')
  expect((await load()).percent).toBe(100)
})

it('adds up the small steps of a touchpad', async () => {
  const zoom = await load()
  for (let i = 0; i < 9; i++) zoom.wheel(wheel(-10))
  expect(zoom.percent).toBe(100)
  zoom.wheel(wheel(-10))
  expect(zoom.percent).toBe(110)
  zoom.wheel(wheel(-90))
  zoom.wheel(wheel(20)) // the other way starts from nothing
  expect(zoom.percent).toBe(110)
  zoom.wheel(wheel(100))
  expect(zoom.percent).toBe(100)
})
