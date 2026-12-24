// Stands in for the Go service under `npm run dev`. The charts are real output of
// the Go packages for invented people (src/fixtures/data.json). A birth that is not
// among them gets the chart of one that is, so its numbers mean nothing.
//
// The address can ask for trouble: ?slow=800, ?jitter (later answers come first),
// ?late=SavePerson:1500 (one slow method), ?fail=Read,Export, ?empty (no saved
// charts), ?export=cancel or long, ?library=damaged (or another state of
// LibraryStatus), ?update=new or manual. window.mockLibrary and window.mockFailing change these later.
import data from '../fixtures/data.json'
import { CANCELLED, EXPORT_CANCELLED, type Api, type Progress } from './api'
import { momentOf } from './time'
import type {
  Aspect, Ashtakoota, BirthData, ChartView, ExportOptions, LibraryStatus, NameCheck, Names, Place, ScanResult, Transit, UpdateInfo, ZoneOffset,
} from './types'

const fixtures = data as unknown as {
  people: BirthData[]
  names: Names
  options: ExportOptions
  charts: Record<string, ChartView>
  compares: Record<string, { score: Ashtakoota; aspects: Aspect[] }>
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

/** A few lines of app/internal/places/thailand.tsv. */
const PLACES: Place[] = [
  ['เมืองเชียงใหม่', 'เชียงใหม่', 18.79, 98.985], ['เชียงดาว', 'เชียงใหม่', 19.365, 98.965],
  ['เมืองเชียงราย', 'เชียงราย', 19.909, 99.832], ['พระนคร', 'กรุงเทพมหานคร', 13.765, 100.499],
  ['บางกะปิ', 'กรุงเทพมหานคร', 13.765, 100.647], ['พระนครศรีอยุธยา', 'พระนครศรีอยุธยา', 14.352, 100.577],
  ['เมืองขอนแก่น', 'ขอนแก่น', 16.447, 102.833], ['เมืองสงขลา', 'สงขลา', 7.199, 100.595], ['หาดใหญ่', 'สงขลา', 7.008, 100.477],
  ['เฉลิมพระเกียรติ', 'สระบุรี', 14.611, 100.908], ['เฉลิมพระเกียรติ', 'นครราชสีมา', 15.005, 102.27],
  ['เมืองอุบลราชธานี', 'อุบลราชธานี', 15.238, 104.849], ['เมืองภูเก็ต', 'ภูเก็ต', 7.891, 98.398],
].map(([name, province, lat, lon]) => ({ name, province, lat, lon, timezone: 'Asia/Bangkok' }) as Place)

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
  TransitAt: (natal, at) => answer('TransitAt', () => {
    const t = new Date(at).getTime()
    const far = (x: Transit) => Math.abs(new Date(x.moment).getTime() - t)
    const near = [...fixtures.transits[likeness(natal)]].sort((x, y) => far(x) - far(y))[0]
    return { ...near, moment: at }
  }),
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
  Places: (q) => answer('Places', () => PLACES.filter((p) => (p.name + p.province).includes(q.trim()))),
  PlacesOnline: (q) => answer('PlacesOnline', () => [
    { name: 'Nowhere', province: 'Nowhere', lat: 0, lon: 0, timezone: '' }, // Go sends no timezone when it is not known
    { name: q.trim(), province: 'England, United Kingdom', lat: 51.5074, lon: -0.1278, timezone: 'Europe/London' },
  ]),
  ExportOptions: () => answer('ExportOptions', () => fixtures.options),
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
