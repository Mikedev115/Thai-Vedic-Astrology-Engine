// The Api over the Go engine in WebAssembly, with the library in the IndexedDB of
// the device. It takes the place of the desktop bridge when VITE_TARGET is mobile.
import { useService, type Api, type Progress } from '../api'
import type { BirthData, ExportRequest, ExportResult, LibraryStatus } from '../types'
import * as deliver from './deliver'
import * as store from './store'
import * as wasm from './wasm'
import { calculator, onScanProgress, scanner } from './worker-client'

const LIBRARY: LibraryStatus = { state: 'ok', path: 'คลังดวงในแอปเครื่องนี้', kept: '' }
const NO_UPDATE = 'แอป Android ไม่อัปเดตในตัว — โหลด APK รุ่นใหม่จาก Releases มาลงทับ'
const DOWNLOAD_PAGE = 'https://github.com/Mikedev115/Thai-Vedic-Astrology-Engine/releases/latest'

/** The texts of app/internal/export's file names, which ExportContent does not give for a printed PDF. */
function cleanText(text: string): string {
  return text
    .replace(/[\u200b\u200e\u200f\ufeff\u202a-\u202e\u2060-\u2069\ufff9-\ufffb]/g, '')
    .replace(/[\u0000-\u001f\s]+/g, ' ')
    .trim()
}

function shorten(text: string, max: number): string {
  if (text.length <= max) return text
  let out = ''
  for (const ch of text) {
    if (out.length + ch.length > max) break
    out += ch
  }
  return out
}

/** A name Windows accepts, as safeName in app/internal/export/file.go. */
function safeName(text: string): string {
  let name = text.replace(/[<>:"/\\|?*]/g, ' ').replace(/\s+/g, ' ').trim()
  name = shorten(name, 120)
  name = name.replace(/^[ .]+|[ .]+$/g, '')
  if (!name) return 'รายงาน'
  if (/^(con|prn|aux|nul|conin\$|conout\$|clock\$|(com|lpt)[0-9¹²³])\s*(\.|$)/i.test(name)) name = `_${name}`
  return name
}

function pdfBase(req: ExportRequest): string {
  const name = (b: BirthData | null) => cleanText(b?.name ?? '')
  if (req.report === 'natal') return `ดวงกำเนิด ${name(req.a)}`
  if (req.report === 'compare') return `ดวงสมพงษ์ ${shorten(name(req.a), 40)} กับ ${shorten(name(req.b), 40)}`
  if (req.report === 'transit') return `ดาวจร ${name(req.a)}`
  return `ปฏิทินดาวจร ${shorten(cleanText(req.scan?.natal.birth.name ?? req.a.name), 50)}`
}

async function exportReport(req: ExportRequest): Promise<ExportResult> {
  if (req.format === 'pdf') {
    const html = await wasm.call<string>('ExportPreview', req)
    const path = await deliver.printPdf(html, safeName(pdfBase(req)))
    return { path, cancelled: false }
  }
  // The Go bridge names the field mimeType; an older envelope called it mime.
  const file = await wasm.call<{ name: string; mime?: string; mimeType?: string; data: string }>('ExportContent', req)
  const path = await deliver.saveFile(file.name, file.mimeType ?? file.mime ?? 'application/octet-stream', file.data)
  return { path, cancelled: false }
}

function listen(event: Progress, back: (done: number) => void): () => void {
  if (event !== 'scan:progress') return () => {}
  return onScanProgress(back)
}

export const api: Api = {
  Names: () => wasm.call('Names'),
  Read: (b) => wasm.call('Read', b),
  Compare: (a, b) => wasm.call('Compare', a, b),
  TransitAt: (natal, at) => wasm.call('TransitAt', natal, at),
  SkyAt: (at) => wasm.call('SkyAt', at),
  SkyPath: (from, minutes, count) => calculator.call('SkyPath', from, minutes, count),
  SkyPaces: (from, count) => calculator.call('SkyPaces', from, count),
  SkyEvents: (from, to) => calculator.call('SkyEvents', from, to),
  Scan: (req) => scanner.call(req),
  CancelScan: async () => scanner.cancel(),
  CheckName: (name, b) => wasm.call('CheckName', name, b),
  People: (search) => store.people(search),
  SavePerson: (b) => store.save(b),
  DeletePerson: (id) => store.remove(id),
  OldDatabases: async () => [],
  LibraryStatus: async () => ({ ...LIBRARY }),
  ResetLibrary: async () => ({ ...LIBRARY }),
  ZoneOffsets: (timezone) => wasm.call('ZoneOffsets', timezone),
  ImportOld: async () => {
    throw new Error('นำเข้าจากโปรแกรมเดิมได้เฉพาะบนคอมพิวเตอร์')
  },
  AllPlaces: () => wasm.call('AllPlaces'),
  Places: (query) => wasm.call('Places', query),
  PlacesOnline: (query) => wasm.call('PlacesOnline', query),
  ExportOptions: () => wasm.call('ExportOptions'),
  ExportPreview: (req) => wasm.call('ExportPreview', req),
  Export: (req) => exportReport(req),
  CancelExport: async () => {},
  OpenFile: (path) => deliver.openFile(path),
  ShowInFolder: () => deliver.showInFolder(),
  AppVersion: async () => String(import.meta.env.VITE_APP_VERSION || ''),
  KnownUpdate: async () => '',
  CheckUpdate: async () => {
    throw new Error(NO_UPDATE)
  },
  DownloadUpdate: async () => {
    throw new Error(NO_UPDATE)
  },
  CancelUpdate: async () => {
    throw new Error(NO_UPDATE)
  },
  InstallUpdate: async () => {
    throw new Error(NO_UPDATE)
  },
  OpenDownloadPage: async () => {
    window.open(DOWNLOAD_PAGE, '_system')
  },
}

/** Takes over from the desktop bridge and starts the engine; the Android app calls this once. */
export async function connectMobile(): Promise<void> {
  useService(api, listen)
  await wasm.load()
  // Back imports the app state, so it is taken after the bridge is in place.
  const { listenBack } = await import('./back')
  await listenBack()
}
