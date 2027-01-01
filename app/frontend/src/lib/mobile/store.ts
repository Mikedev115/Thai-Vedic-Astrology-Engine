// The saved charts (คลังดวง) in the IndexedDB of the device. The rules follow
// app/internal/store/store.go: the same trimming, the same identity for duplicates,
// newest first, and a birth that cannot be calculated is refused by the engine.
import type { BirthData } from '../types'
import { call } from './wasm'

const DB = 'aetox-astro'
const VERSION = 1
const STORE = 'people'

const EMPTY_NAME = 'กรุณาใส่ชื่อ'
const NOT_FOUND = 'ไม่พบดวงนี้ในคลัง อาจถูกลบไปแล้ว'
const DUPLICATE = 'มีดวงที่ชื่อ เวลาเกิด และสถานที่ตรงกันอยู่ในคลังแล้ว'
const BROKEN = 'ใช้คลังดวงในเครื่องนี้ไม่ได้ กรุณาลองใหม่อีกครั้ง'

interface Row extends BirthData {
  createdAt: number
}

let opening: Promise<IDBDatabase> | undefined
let opened: IDBDatabase | undefined

function connect(): Promise<IDBDatabase> {
  if (!opening) {
    opening = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DB, VERSION)
      request.onupgradeneeded = () => {
        request.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true })
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error ?? new Error(BROKEN))
    }).then((db) => {
      opened = db
      db.onversionchange = () => closeDb()
      return db
    }).catch((error: unknown) => {
      opening = undefined
      throw error
    })
  }
  return opening
}

/** Closes the open database; the next call opens it again, as a test starts over. */
export function closeDb(): void {
  const db = opened
  opening = undefined
  opened = undefined
  db?.close()
}

function ask<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error(BROKEN))
  })
}

function completed(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error(BROKEN))
    tx.onabort = () => reject(tx.error ?? new Error(BROKEN))
  })
}

async function transact<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => Promise<T>): Promise<T> {
  const db = await connect()
  const tx = db.transaction(STORE, mode)
  const done = completed(tx)
  try {
    const result = await work(tx.objectStore(STORE))
    await done // the write is on disk before the answer is given
    return result
  } catch (error) {
    done.catch(() => {}) // the abort below is ours
    try {
      tx.abort()
    } catch {
      // the transaction has ended already
    }
    throw error
  }
}

const SPACE = /^[\s\u200b\ufeff]+|[\s\u200b\ufeff]+$/g

/** Drops the invisible marks Thai text copied from the web carries, as store.go does. */
export function trim(text: string): string {
  return text.replace(SPACE, '')
}

function birthOf(row: Row): BirthData {
  return {
    id: row.id, name: row.name, year: row.year, month: row.month, day: row.day, hour: row.hour, minute: row.minute,
    lat: row.lat, lon: row.lon, place: row.place, timezone: row.timezone,
  }
}

function fieldsOf(b: BirthData): Omit<BirthData, 'id'> {
  return {
    name: b.name, year: b.year, month: b.month, day: b.day, hour: b.hour, minute: b.minute,
    lat: b.lat, lon: b.lon, place: b.place, timezone: b.timezone,
  }
}

const pad = (n: number, width: number) => String(n).padStart(width, '0')

function coordinate(x: number): string {
  const text = x.toFixed(5)
  return text === '-0.00000' ? '0.00000' : text
}

/**
 * Equal for two entries of the same person, as identityOf in store.go: same name,
 * local birth time, timezone and coordinates to about a metre. The place name is
 * left out, because the same spot is written in many ways.
 */
export function identityOf(b: BirthData): string {
  return `${pad(b.year, 4)}-${pad(b.month, 2)}-${pad(b.day, 2)} ${pad(b.hour, 2)}:${pad(b.minute, 2)}|${coordinate(b.lat)}|${coordinate(b.lon)}|${b.timezone}|${b.name}`
}

async function clean(b: BirthData): Promise<BirthData> {
  const out: BirthData = { ...b, name: trim(b.name), place: trim(b.place) }
  if (!out.name) throw new Error(EMPTY_NAME)
  await call('Read', out) // the engine refuses a moment or place that cannot be calculated
  return out
}

/**
 * Inserts a chart with ID 0, or replaces every field of the chart with that ID.
 * Inserting a person who is already there returns the existing chart; its place
 * name is filled in when it had none. Changing a chart into a copy of another is
 * refused as a duplicate.
 */
export async function save(input: BirthData): Promise<BirthData> {
  const b = await clean(input)
  const identity = identityOf(b)
  return transact('readwrite', async (store) => {
    const rows = (await ask(store.getAll())) as Row[]
    if (b.id) {
      const found = rows.find((r) => r.id === b.id)
      if (!found) throw new Error(NOT_FOUND)
      if (rows.some((r) => r.id !== b.id && identityOf(r) === identity)) throw new Error(DUPLICATE)
      const row: Row = { ...fieldsOf(b), id: b.id, createdAt: found.createdAt }
      await ask(store.put(row))
      return birthOf(row)
    }
    const same = rows.find((r) => identityOf(r) === identity)
    if (same) {
      if (!same.place && b.place) {
        same.place = b.place
        await ask(store.put(same))
      }
      return birthOf(same)
    }
    const key = await ask(store.add({ ...fieldsOf(b), createdAt: Date.now() }))
    return { ...fieldsOf(b), id: Number(key) }
  })
}

/** The charts whose name or place contains search, newest first. Never null. */
export async function people(search: string): Promise<BirthData[]> {
  const needle = trim(search).toLowerCase()
  const rows = await transact('readonly', async (store) => (await ask(store.getAll())) as Row[])
  return rows
    .filter((r) => !needle || r.name.toLowerCase().includes(needle) || r.place.toLowerCase().includes(needle))
    .sort((a, b) => b.createdAt - a.createdAt || b.id - a.id)
    .map(birthOf)
}

/** Removes one chart for good. */
export async function remove(id: number): Promise<void> {
  await transact('readwrite', async (store) => {
    const found = await ask(store.get(id))
    if (found === undefined) throw new Error(NOT_FOUND)
    await ask(store.delete(id))
  })
}
