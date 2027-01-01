import { afterEach, expect, it, vi } from 'vitest'
import { call, on } from '../src/lib/mobile/wasm'

const scope = globalThis as unknown as { astro?: unknown }

afterEach(() => {
  delete scope.astro
})

function bridge(reply: (method: string, args: string) => Promise<string>) {
  const calls: [string, string][] = []
  const events = { on: vi.fn(), off: vi.fn(), cancel: vi.fn() }
  scope.astro = {
    call: (method: string, args: string) => {
      calls.push([method, args])
      return reply(method, args)
    },
    ...events,
  }
  return { calls, events }
}

it('sends the method and its arguments as a JSON array, and returns the value', async () => {
  const { calls } = bridge(async () => JSON.stringify({ ok: true, value: { sign: 3 } }))
  expect(await call('Names')).toEqual({ sign: 3 })
  expect(calls[0]).toEqual(['Names', '[]'])
  expect(await call('Read', { name: 'ก' }, 2)).toEqual({ sign: 3 })
  expect(calls[1]).toEqual(['Read', '[{"name":"ก"},2]'])
})

it('throws the Thai error of an envelope that failed', async () => {
  bridge(async () => JSON.stringify({ ok: false, error: 'กรุณาใส่ชื่อ' }))
  await expect(call('Read', {})).rejects.toThrow(new Error('กรุณาใส่ชื่อ'))
  bridge(async () => JSON.stringify({ ok: false }))
  await expect(call('Read', {})).rejects.toThrow(new Error('เกิดข้อผิดพลาดในโปรแกรม กรุณาลองใหม่อีกครั้ง'))
})

it('passes events to the bridge and lets them go again', () => {
  const { events } = bridge(async () => '')
  const fn = vi.fn()
  const stop = on('scan:progress', fn)
  expect(events.on).toHaveBeenCalledWith('scan:progress', fn)
  stop()
  expect(events.off).toHaveBeenCalledWith('scan:progress', fn)
})
