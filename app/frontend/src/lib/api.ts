// Every call to the Go service goes through this module.
import type {
  BirthData, ChartView, CompareView, ExportOptions, ExportRequest, ExportResult,
  ImportResult, LibraryStatus, NameCheck, Names, Pace, Place, ScanRequest, ScanResult, Transit, TransitEvent, UpdateInfo, ZoneOffset,
} from './types'

export interface Api {
  Names(): Promise<Names>
  Read(b: BirthData): Promise<ChartView>
  Compare(a: BirthData, b: BirthData): Promise<CompareView>
  TransitAt(natal: BirthData, at: string): Promise<Transit>
  SkyAt(at: string): Promise<Transit>
  SkyPath(from: string, minutes: number, count: number): Promise<number[][]>
  SkyPaces(from: string, count: number): Promise<Pace[][]>
  SkyEvents(from: string, to: string): Promise<TransitEvent[] | null>
  Scan(req: ScanRequest): Promise<ScanResult>
  CancelScan(): Promise<void>
  CheckName(name: string, b: BirthData): Promise<NameCheck>
  People(search: string): Promise<BirthData[]>
  SavePerson(b: BirthData): Promise<BirthData>
  DeletePerson(id: number): Promise<void>
  OldDatabases(): Promise<string[]>
  LibraryStatus(): Promise<LibraryStatus>
  ResetLibrary(): Promise<LibraryStatus>
  ZoneOffsets(timezone: string): Promise<ZoneOffset[]>
  ImportOld(path: string): Promise<ImportResult>
  AllPlaces(): Promise<Place[]>
  Places(query: string): Promise<Place[]>
  PlacesOnline(query: string): Promise<Place[]>
  ExportOptions(): Promise<ExportOptions>
  ExportPreview(req: ExportRequest): Promise<string>
  Export(req: ExportRequest): Promise<ExportResult>
  CancelExport(): Promise<void>
  OpenFile(path: string): Promise<void>
  ShowInFolder(path: string): Promise<void>
  AppVersion(): Promise<string>
  KnownUpdate(): Promise<string>
  CheckUpdate(): Promise<UpdateInfo>
  DownloadUpdate(): Promise<void>
  CancelUpdate(): Promise<void>
  InstallUpdate(): Promise<void>
  OpenDownloadPage(): Promise<void>
}

/** What Scan, DownloadUpdate and Export reject with after they were cancelled: an outcome, not an error. */
export const CANCELLED = 'ยกเลิกแล้ว'
export const EXPORT_CANCELLED = 'ยกเลิกการส่งออกแล้ว'

/** Events with a number from 0 to 1. */
export type Progress = 'scan:progress' | 'update:progress'

interface WailsWindow {
  go?: { main?: { App?: Api } }
  runtime?: {
    EventsOn(name: string, back: (...data: unknown[]) => void): () => void
    WindowSetDarkTheme(): void
    WindowSetLightTheme(): void
    WindowSetSystemDefaultTheme(): void
  }
}

const wails = globalThis as unknown as WailsWindow

let service: Api | undefined
let listen: (event: Progress, back: (done: number) => void) => () => void = () => () => {}

/** True when the page runs on Android over the wasm engine, not the desktop bridge. */
export let android = false

/** Lets the mobile service take the place of the bridge; not for the desktop or the mock. */
export function useService(next: Api, on: (event: Progress, back: (done: number) => void) => () => void): void {
  service = next
  listen = on
}

/**
 * Finds the Go service. In a normal browser under `npm run dev` the mock takes
 * its place. A built app never contains the mock: without Go it says so.
 */
export async function connect(): Promise<void> {
  service = wails.go?.main?.App
  if (service) {
    listen = (event, back) => wails.runtime?.EventsOn(event, (done) => back(Number(done))) ?? (() => {})
    return
  }
  if (import.meta.env.VITE_TARGET === 'mobile') {
    const mobile = await import('./mobile/service')
    android = true
    await mobile.connectMobile()
    return
  }
  if (!import.meta.env.DEV) throw new Error('หน้าจอนี้ต้องเปิดจากโปรแกรม Astro')
  const mock = await import('./mock')
  service = mock.api
  listen = mock.onProgress
}

/** Calls a method; both a rejected promise and a broken bridge end up as one. */
export const api = new Proxy({} as Api, {
  get: (_, name: string) => async (...args: unknown[]) => {
    const method = (service as unknown as Record<string, (...a: unknown[]) => unknown> | undefined)?.[name]
    if (!method) throw new Error(`โปรแกรมส่วนคำนวณไม่มีคำสั่ง ${name}`)
    // Svelte state is a proxy, which the bridge should not have to know about.
    return method(...args.map((a) => (a && typeof a === 'object' ? plain(a) : a)))
  },
})

function plain(value: object): unknown {
  return JSON.parse(JSON.stringify(value))
}

/** Colours the title bar like the page; null follows Windows. */
export function setWindowTheme(theme: 'light' | 'dark' | null): void {
  if (theme === 'dark') wails.runtime?.WindowSetDarkTheme()
  else if (theme === 'light') wails.runtime?.WindowSetLightTheme()
  else wails.runtime?.WindowSetSystemDefaultTheme()
}

/** Makes the whole page larger or smaller, like the zoom of a browser. 1 is the normal size. */
export function setWindowZoom(zoom: number): void {
  const view = (globalThis as unknown as { chrome?: { webview?: { postMessage(text: string): void } } }).chrome?.webview
  if (view) view.postMessage(`aetox:zoom:${zoom}`) // read in third_party/go-webview2/pkg/edge/zoom.go
  else document.documentElement.style.setProperty('zoom', String(zoom)) // a browser, for the mock
}

/** Listens until the returned function is called. */
export const onProgress = (event: Progress, back: (done: number) => void) => listen(event, back)

/** The text of a failure. Go sends a Thai sentence; anything else, such as a type error of the bridge, is not for the user. */
export function messageOf(error: unknown): string {
  const text = error instanceof Error ? error.message : typeof error === 'string' ? error : ''
  return /[ก-ฮ]/.test(text) ? text.trim() : 'เกิดข้อผิดพลาดในโปรแกรม กรุณาลองใหม่อีกครั้ง'
}
