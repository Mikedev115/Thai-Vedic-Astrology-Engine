import 'fake-indexeddb/auto'
import { beforeEach, expect, it, vi } from 'vitest'
import type { BirthData } from '../src/lib/types'

const read = vi.fn(async (_b: BirthData) => ({ ok: true }))
vi.mock('../src/lib/mobile/wasm', () => ({
  call: (method: string, ...args: unknown[]) => {
    if (method === 'Read') return read(args[0] as BirthData)
    return Promise.reject(new Error(`unexpected ${method}`))
  },
}))
const store = await import('../src/lib/mobile/store')

const person = (over: Partial<BirthData> = {}): BirthData => ({
  id: 0, name: 'สมหญิง', year: 1992, month: 7, day: 25, hour: 23, minute: 20,
  lat: 7.2, lon: 100.6, place: 'สงขลา', timezone: 'Asia/Bangkok', ...over,
})

function wipe(): Promise<void> {
  store.closeDb()
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase('aetox-astro')
    request.onsuccess = () => resolve()
    request.onerror = () => reject(request.error)
  })
}

beforeEach(async () => {
  read.mockClear()
  read.mockResolvedValue({ ok: true })
  await wipe()
})

it('trims texts like store.go, drops invisible marks, and refuses an empty name', async () => {
  await expect(store.save(person({ name: '\u200b \ufeff' }))).rejects.toThrow('กรุณาใส่ชื่อ')
  expect(read).not.toHaveBeenCalled()
  const saved = await store.save(person({ name: '  สมหญิง\u200b ', place: '\ufeffสงขลา  ' }))
  expect(saved.name).toBe('สมหญิง')
  expect(saved.place).toBe('สงขลา')
  expect(saved.id).toBeGreaterThan(0)
  expect(saved).not.toHaveProperty('createdAt')
  expect(read).toHaveBeenCalledTimes(1)
  expect(read.mock.calls[0][0]).toMatchObject({ name: 'สมหญิง', place: 'สงขลา' })
})

it('lets the engine refuse a birth that cannot be calculated', async () => {
  read.mockRejectedValueOnce(new Error('วันที่หรือเวลาไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง'))
  await expect(store.save(person())).rejects.toThrow('วันที่หรือเวลาไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง')
  expect(await store.people('')).toEqual([])
})

it('inserting a person already there returns the old chart and fills its empty place', async () => {
  const first = await store.save(person({ place: '' }))
  const again = await store.save(person({ place: 'กรุงเทพมหานคร' }))
  expect(again.id).toBe(first.id)
  expect(again.place).toBe('กรุงเทพมหานคร')
  const [stored] = await store.people('')
  expect(stored).toMatchObject({ id: first.id, place: 'กรุงเทพมหานคร' })
  // The place name is not part of the identity: another place keeps the stored one.
  const other = await store.save(person({ place: 'ภูเก็ต' }))
  expect(other).toMatchObject({ id: first.id, place: 'กรุงเทพมหานคร' })
  expect(await store.people('')).toHaveLength(1)
})

it('replaces every field of the chart with that id', async () => {
  const saved = await store.save(person({ name: 'ก' }))
  const edited = await store.save({ ...saved, name: 'ก แก้', place: 'เชียงใหม่', hour: 6, minute: 5, lat: 18.8, lon: 98.9 })
  expect(edited).toMatchObject({ id: saved.id, name: 'ก แก้', place: 'เชียงใหม่', hour: 6, minute: 5, lat: 18.8, lon: 98.9 })
  expect(await store.people('')).toEqual([edited])
})

it('refuses an edit that copies another chart, and editing a missing chart', async () => {
  const a = await store.save(person({ name: 'ก' }))
  const b = await store.save(person({ name: 'ข', minute: 21 }))
  await expect(store.save({ ...b, name: 'ก', minute: 20 })).rejects.toThrow('มีดวงที่ชื่อ เวลาเกิด และสถานที่ตรงกันอยู่ในคลังแล้ว')
  await expect(store.save({ ...a, id: 999 })).rejects.toThrow('ไม่พบดวงนี้ในคลัง อาจถูกลบไปแล้ว')
  expect((await store.people('')).map((x) => x.name)).toEqual(['ข', 'ก'])
})

it('deletes a chart, and says so when it is gone already', async () => {
  const saved = await store.save(person())
  await store.remove(saved.id)
  expect(await store.people('')).toEqual([])
  await expect(store.remove(saved.id)).rejects.toThrow('ไม่พบดวงนี้ในคลัง อาจถูกลบไปแล้ว')
})

it('searches name and place without case, newest first, tie by id', async () => {
  const now = vi.spyOn(Date, 'now')
  now.mockReturnValue(1000)
  const alice = await store.save(person({ name: 'Alice', place: 'Bangkok' }))
  now.mockReturnValue(2000)
  const bob = await store.save(person({ name: 'บ็อบ', place: 'เชียงใหม่', minute: 1 }))
  now.mockReturnValue(2000)
  const carol = await store.save(person({ name: 'Carol', place: 'Phuket', minute: 2 }))
  now.mockRestore()

  expect((await store.people('')).map((x) => x.id)).toEqual([carol.id, bob.id, alice.id])
  expect((await store.people('  ali ')).map((x) => x.id)).toEqual([alice.id])
  expect((await store.people('bangkok')).map((x) => x.id)).toEqual([alice.id])
  expect((await store.people('เชียง')).map((x) => x.id)).toEqual([bob.id])
  expect(await store.people('ไม่มีแน่')).toEqual([])
})

it('computes the identity as store.go does', () => {
  const b = person({ lat: -0.000001, lon: 0 })
  expect(store.identityOf(b)).toBe('1992-07-25 23:20|0.00000|0.00000|Asia/Bangkok|สมหญิง')
})
