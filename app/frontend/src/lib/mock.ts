// Stands in for the Go service under `npm run dev`. The charts are real output of
// the Go packages for invented people (src/fixtures/data.json). A birth that is not
// among them gets the chart of one that is, so its numbers mean nothing.
//
// The address can ask for trouble: ?slow=800, ?jitter (later answers come first),
// ?late=SavePerson:1500 (one slow method), ?fail=Read,Export, ?empty (no saved
// charts), ?export=cancel or long, ?library=damaged (or another state of
// LibraryStatus), ?update=new or manual. window.mockLibrary and window.mockFailing change these later.
import thailand from '../../../internal/places/thailand.tsv?raw'
import data from '../fixtures/data.json'
import { preview } from './mockpreview'
import { CANCELLED, EXPORT_CANCELLED, type Api, type Progress } from './api'
import { spotOf } from './path'
import { speed, WORLDS, type World } from './space/astro'
import { paceOf } from './space/pace'
import { momentOf } from './time'
import { PLANETS } from './types'
import type {
  Aspect, BirthData, ChartView, ExportOptions, LibraryStatus, NameCheck, Names, Place, Rule, ScanResult, Transit, UpdateInfo, ZoneOffset,
} from './types'

const fixtures = data as unknown as {
  people: BirthData[]
  names: Names
  options: ExportOptions
  charts: Record<string, ChartView>
  compares: Record<string, { rules: Rule[]; aspects: Aspect[] }>
  transits: Record<string, Transit[]>
  scans: Record<string, ScanResult>
  zones: Record<string, ZoneOffset[]>
}

const ask = new URLSearchParams(location.search)
const failing = (ask.get('fail') ?? '').split(',')
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))
let calls = 0
/** Names of the calls made, for the end-to-end test. */
const log: string[] = []
const library = { state: (ask.get('library') ?? 'ok') as LibraryStatus['state'] }
Object.assign(window, { mockCalls: log, mockLibrary: library, mockFailing: failing })
const late = (ask.get('late') ?? '').split(':')

async function answer<T>(name: string, make: () => T): Promise<T> {
  calls++
  log.push(name)
  await wait(late[0] === name ? Number(late[1]) : ask.has('jitter') ? Math.max(20, 700 - calls * 60) : Number(ask.get('slow') ?? 60))
  if (failing.includes(name)) throw 'ทำงานไม่สำเร็จ (ข้อความทดสอบจากโหมดตัวอย่าง)'
  return structuredClone(make())
}

let people = ask.has('empty') ? [] : [...fixtures.people]
let nextID = 100

/** The fixture of the same birth, or any other one. */
function likeness(b: BirthData): string {
  const same = fixtures.people.find((p) => p.year === b.year && p.month === b.month && p.day === b.day &&
    p.hour === b.hour && p.minute === b.minute && p.lat === b.lat)
  return String(same?.id ?? ((b.year + b.month * 7 + b.day) % fixtures.people.length) + 1)
}

/** The texts of app/errors.go. */
const LIBRARY = {
  ok: '',
  damaged: 'ไฟล์คลังดวงเสียหาย เปิดไม่ได้',
  locked: 'ไฟล์คลังดวงถูกโปรแกรมอื่นใช้อยู่ กรุณาปิดโปรแกรมนั้นแล้วลองใหม่',
  readonly: 'ไฟล์คลังดวงเขียนไม่ได้ กรุณาตรวจสิทธิ์ของไฟล์และพื้นที่ในดิสก์',
  newer: 'ไฟล์คลังดวงสร้างจากโปรแกรมรุ่นใหม่กว่า กรุณาอัปเดตโปรแกรม',
  other: 'เกิดข้อผิดพลาดในโปรแกรม กรุณาลองใหม่อีกครั้ง',
}
function needLibrary(writing: boolean) {
  if (library.state !== 'ok' && (writing || library.state !== 'readonly')) throw LIBRARY[library.state]
}
const FILE = 'C:\\Users\\ตัวอย่าง\\AppData\\Roaming\\Aetox Astro\\charts.db'

function offsets(zone: string): ZoneOffset[] {
  if (!fixtures.zones[zone]) throw 'ไม่รู้จักเขตเวลานี้ กรุณาเลือกเขตเวลาใหม่'
  return fixtures.zones[zone]
}

/** Not through the loaded timezones of the page, to notice when it forgot one. */
function moment(b: BirthData): string {
  const found = momentOf(b, offsets(b.timezone))
  if (!found) throw 'เวลานี้ไม่มีอยู่จริง เพราะวันนั้นมีการหมุนนาฬิกาไปข้างหน้า กรุณาตรวจสอบเวลา'
  return found.toISOString()
}

function read(b: BirthData): ChartView {
  const v = fixtures.charts[likeness(b)]
  return { ...v, chart: { ...v.chart, birth: b, moment: moment(b) } }
}

const PLACES: Place[] = thailand.split(/\r?\n/).filter((line) => line && !line.startsWith('#')).map((line) => {
  const [province, , name, , lat, lon] = line.split('\t')
  return { name, province, lat: Number(lat), lon: Number(lon), timezone: 'Asia/Bangkok' }
})

/** The skies of the fixtures in time order, to move between. */
const skies = [...fixtures.transits[1]].sort((a, b) => Date.parse(a.moment) - Date.parse(b.moment))
/** Mean degrees a day, in the order of PLANETS: how often a planet went round between two skies. */
const MEAN = [0.986, 13.176, 0.524, 0.986, 0.083, 0.986, 0.033, -0.053, -0.53, 0.012]
function longitudes(ms: number): number[] {
  const i = Math.max(0, Math.min(skies.length - 2, skies.findLastIndex((s) => Date.parse(s.moment) <= ms)))
  const [a, b] = [skies[i], skies[i + 1]]
  const [from, to] = [Date.parse(a.moment), Date.parse(b.moment)]
  return a.placements.map((p, k) => {
    const mean = (MEAN[k] * (to - from)) / 86_400_000
    const way = b.placements[k].longitude - p.longitude
    return (((p.longitude + ((way + 360 * Math.round((mean - way) / 360)) * (ms - from)) / (to - from)) % 360) + 360) % 360
  })
}
/** The nearest sky of the fixtures with its planets moved along the same path as SkyPath, as in Go. */
function nearestSky(person: string, at: string): Transit {
  const t = Date.parse(at)
  const far = (x: Transit) => Math.abs(Date.parse(x.moment) - t)
  const near = [...fixtures.transits[person]].sort((x, y) => far(x) - far(y))[0]
  if (!far(near)) return { ...near, moment: at }
  const path = longitudes(t)
  return {
    ...near, moment: at,
    placements: near.placements.map((p, k) => {
      const { longitude, sign, degreeInSign } = spotOf(p.body, path[k])
      return {
        ...p, longitude, sign, degreeInSign, house: ((sign - near.lagnaSign + 12) % 12) + 1,
        nakshatra: Math.floor((longitude * 3) / 40) + 1, pada: (Math.floor((longitude * 3) / 10) % 4) + 1,
      }
    }),
  }
}

const listeners: Record<Progress, Set<(done: number) => void>> = { 'scan:progress': new Set(), 'update:progress': new Set() }
export const onProgress = (event: Progress, back: (done: number) => void) => {
  listeners[event].add(back)
  return () => { listeners[event].delete(back) }
}
let scanning = 0
let running = 0 // the scan that nobody cancelled yet
let exportStopped = false

/** What the server has: ?update=new, or manual for one that only the download page has. */
const update: UpdateInfo = {
  current: '2.0.0', version: '', notes: '', size: 0, manual: '',
  ...(ask.has('update') && {
    version: '2.1.0', size: 18_350_080,
    notes: 'รุ่นตัวอย่าง\n\n- เพิ่มการอัปเดตจากในโปรแกรม\n- แก้คำผิด <b>ข้อความธรรมดา</b>\n' + '- รายการยาว ๆ เพื่อดูการเลื่อน\n'.repeat(12),
  }),
  ...(ask.get('update') === 'manual' && { size: 0, manual: 'โฟลเดอร์ที่โปรแกรมอยู่ไม่ให้เขียนไฟล์ จึงอัปเดตจากในโปรแกรมไม่ได้ กรุณาดาวน์โหลดจากหน้าเว็บ' }),
}
let updateStopped = false

export const api: Api = {
  Names: () => answer('Names', () => fixtures.names),
  Read: (b) => answer('Read', () => read(b)),
  Compare: (a, b) => answer('Compare', () => ({
    a: read(a), b: read(b), ...fixtures.compares[`${likeness(a)}-${likeness(b)}`],
  })),
  TransitAt: (natal, at) => answer('TransitAt', () => nearestSky(likeness(natal), at)),
  SkyAt: (at) => answer('SkyAt', () => {
    const sky = nearestSky('1', at)
    return { ...sky, lagnaSign: 0, aspects: [], placements: sky.placements.map((p) => ({ ...p, house: 0, lordships: [] })) }
  }),
  SkyPath: (from, minutes, count) => answer('SkyPath', () => Array.from({ length: count }, (_, i) => longitudes(Date.parse(from) + i * minutes * 60_000))),
  /** The real sky stands in for Suriyayat. */
  SkyPaces: (from, count) => answer('SkyPaces', () => Array.from({ length: count }, (_, i) => PLANETS.map((b) =>
    WORLDS.includes(b as World) ? paceOf(b as World, speed(b as World, Date.parse(from) + i * 86_400_000)) : b === 'Rahu' || b === 'Ketu' ? 'back' : 'usual'))),
  SkyEvents: (from, to) => answer('SkyEvents', () => (fixtures.scans[1].events ?? []).filter((e) => e.time >= from && e.time <= to)
    .map((e) => ({ ...e, aspects: [], transit: { ...e.transit, house: 0, lordships: [] } }))),
  async Scan(req) {
    if (running) throw 'กำลังค้นหาอยู่ กรุณารอให้เสร็จหรือกดยกเลิกก่อน'
    const mine = running = ++scanning
    for (let i = 0; i <= 20; i++) {
      for (const back of listeners['scan:progress']) back(i / 20)
      await wait(Number(ask.get('slow') ?? 60))
      if (mine !== running) throw CANCELLED
    }
    running = 0
    return answer('Scan', () => {
      const all = fixtures.scans[likeness(req.natal)] ?? fixtures.scans[1]
      const events = (all.events ?? []).filter((e) =>
        req.bodies.includes(e.body) && e.time >= req.from && e.time <= req.to)
      if (!req.natal.timezone) { // the sky alone
        return { request: req, natal: {} as ScanResult['natal'], events: events.map((e) => ({ ...e, aspects: [], transit: { ...e.transit, house: 0 } })) }
      }
      return { request: req, natal: read(req.natal).chart, events }
    })
  },
  async CancelScan() { log.push('CancelScan'); running = 0 },
  CheckName: (name, b) => answer('CheckName', () => checkName(name, read(b))),
  People: (search) => answer('People', () => {
    needLibrary(false)
    return people.filter((p) => (p.name + p.place).toLowerCase().includes(search.trim().toLowerCase()))
  }),
  SavePerson: (b) => answer('SavePerson', () => {
    needLibrary(true)
    if (!b.name.trim()) throw 'กรุณาใส่ชื่อก่อนบันทึก'
    const saved = { ...b, id: b.id || nextID++ }
    people = b.id ? people.map((p) => (p.id === b.id ? saved : p)) : [saved, ...people]
    return saved
  }),
  DeletePerson: (id) => answer('DeletePerson', () => { needLibrary(true); people = people.filter((p) => p.id !== id) }),
  OldDatabases: () => answer('OldDatabases', () => (ask.has('empty') ? [] : ['C:\\ตัวอย่าง\\AetoxAstro\\data\\astrology.db'])),
  LibraryStatus: () => answer('LibraryStatus', () => ({ state: library.state, path: FILE, kept: '' })),
  ResetLibrary: () => answer('ResetLibrary', () => {
    if (library.state === 'ok') throw 'ไฟล์คลังดวงไม่ได้เสียหาย จึงไม่ต้องเริ่มใหม่'
    if (library.state !== 'damaged') throw LIBRARY[library.state]
    library.state = 'ok'
    people = []
    return { state: 'ok', path: FILE, kept: FILE.replace('charts.db', 'charts-damaged-2026-12-24-131700.db') } as LibraryStatus
  }),
  ZoneOffsets: (zone) => answer('ZoneOffsets', () => offsets(zone)),
  ImportOld: () => answer('ImportOld', () => ({
    imported: 12, present: 3,
    skipped: [{ id: 8, name: '', reason: 'ไม่มีชื่อ' }, { id: 15, name: 'ตัวอย่าง ค', reason: 'วันที่ 31 กุมภาพันธ์ไม่มีจริง' }],
    adjusted: [{ id: 21, name: 'ตัวอย่าง ง', reason: 'ปี 2535 ถูกเก็บเป็น ค.ศ. จึงแก้เป็น พ.ศ. 2535' }],
  })),
  AllPlaces: () => answer('AllPlaces', () => PLACES),
  Places: (q) => answer('Places', () => PLACES.filter((p) => (p.name + p.province).includes(q.trim())).slice(0, 20)),
  PlacesOnline: (q) => answer('PlacesOnline', () => [
    { name: 'Nowhere', province: 'Nowhere', lat: 0, lon: 0, timezone: '' }, // Go sends no timezone when it is not known
    { name: q.trim(), province: 'England, United Kingdom', lat: 51.5074, lon: -0.1278, timezone: 'Europe/London' },
  ]),
  ExportOptions: () => answer('ExportOptions', () => fixtures.options),
  ExportPreview: async (req) => { await answer('ExportPreview', () => null); return preview(req) },
  async Export(req) {
    exportStopped = false
    for (let i = 0; i < 14; i++) {
      await wait(ask.get('export') === 'long' ? 500 : 50)
      if (exportStopped) throw EXPORT_CANCELLED
    }
    ;(window as unknown as { exports: unknown[] }).exports = [...((window as unknown as { exports?: unknown[] }).exports ?? []), req]
    return answer('Export', () => ask.get('export') === 'cancel'
      ? { path: '', cancelled: true }
      : { path: `C:\\Users\\ตัวอย่าง\\Documents\\ดวงกำเนิด ตัวอย่าง ก.${req.format}`, cancelled: false })
  },
  async CancelExport() { exportStopped = true },
  OpenFile: () => answer('OpenFile', () => undefined),
  ShowInFolder: () => answer('ShowInFolder', () => undefined),
  AppVersion: () => answer('AppVersion', () => update.current),
  KnownUpdate: () => answer('KnownUpdate', () => update.version),
  CheckUpdate: () => answer('CheckUpdate', () => update),
  async DownloadUpdate() {
    updateStopped = false
    for (let i = 0; i <= 20; i++) {
      for (const back of listeners['update:progress']) back(i / 20)
      await wait(Number(ask.get('slow') ?? 60))
      if (updateStopped) throw CANCELLED
    }
    return answer('DownloadUpdate', () => undefined)
  },
  async CancelUpdate() { log.push('CancelUpdate'); updateStopped = true },
  InstallUpdate: () => answer('InstallUpdate', () => undefined), // a browser stays open
  OpenDownloadPage: () => answer('OpenDownloadPage', () => undefined),
}

/** Consonants only need no table; vowels are looked up on อ as in Go. */
function checkName(name: string, v: ChartView): NameCheck {
  const places = v.chart.taksa!.places
  const out: NameCheck = {
    name, places: places.map((p) => ({ name: p.name, body: p.body, letters: [], count: 0 })),
    hasKalakini: false, firstConsonant: '', firstPlace: '', unknown: [],
  }
  for (const ch of name) {
    if (/[\s่-ํ๎ัฯๆ]/.test(ch) || ch === '็') continue
    const letter = [ch, `อ${ch}`, `${ch}อ`].find((l) => places.some((p) => p.letters.includes(l)))
    if (!letter) { if (!out.unknown!.includes(ch)) out.unknown!.push(ch); continue }
    const i = places.findIndex((p) => p.letters.includes(letter))
    const at = out.places[i]
    at.count++
    if (!at.letters!.includes(letter)) at.letters!.push(letter)
    if (!out.firstConsonant && ch >= 'ก' && ch <= 'ฮ') [out.firstConsonant, out.firstPlace] = [letter, at.name]
    if (at.name === 'กาลกิณี') out.hasKalakini = true
  }
  return out
}
