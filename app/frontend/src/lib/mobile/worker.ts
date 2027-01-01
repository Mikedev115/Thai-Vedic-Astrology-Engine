// The Go engine inside a Web Worker, so heavy calculations leave the page responsive.
// The worker is classic, so the Go loader arrives with importScripts.
// Messages: {type:'init', execUrl, wasmUrl}, then {id, method, args}; answers are
// {id, ok, value|error} and {event:'scan:progress', id, done}.
import { engine, type Astro, type Go } from './wasm'

interface Init {
  type: 'init'
  execUrl: string
  wasmUrl: string
}

interface Ask {
  id: number
  method: string
  args: unknown[]
}

const scope = globalThis as unknown as {
  Go?: new () => Go
  astro?: Astro
  importScripts?: (...urls: string[]) => void
  onmessage: ((event: MessageEvent) => void) | null
  postMessage(message: unknown): void
}

const FAILED = 'เปิดส่วนคำนวณไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'
const GENERAL = 'เกิดข้อผิดพลาดในโปรแกรม กรุณาลองใหม่อีกครั้ง'

let init: Init | undefined
let ready: Promise<Astro> | undefined

function begin(msg: Init): Promise<Astro> {
  if (!ready) {
    ready = (async () => {
      scope.importScripts?.(msg.execUrl)
      if (!scope.Go) throw new Error(FAILED)
      return engine(new scope.Go(), msg.wasmUrl)
    })().catch((error: unknown) => {
      ready = undefined
      throw error
    })
  }
  return ready
}

function unwrap(raw: string): unknown {
  const box = JSON.parse(raw) as { ok: boolean; value?: unknown; error?: string }
  if (!box.ok) throw new Error(box.error || GENERAL)
  return box.value
}

async function work(msg: Ask): Promise<void> {
  try {
    if (!init) throw new Error(FAILED)
    const astro = await begin(init)
    if (msg.method !== 'Scan') {
      const value = unwrap(await astro.call(msg.method, JSON.stringify(msg.args)))
      scope.postMessage({ id: msg.id, ok: true, value })
      return
    }
    const progress = (done: number) => scope.postMessage({ event: 'scan:progress', id: msg.id, done })
    astro.on('scan:progress', progress)
    try {
      const value = unwrap(await astro.call(msg.method, JSON.stringify(msg.args)))
      scope.postMessage({ id: msg.id, ok: true, value })
    } finally {
      astro.off('scan:progress', progress)
    }
  } catch (error) {
    scope.postMessage({ id: msg.id, ok: false, error: error instanceof Error ? error.message : String(error) })
  }
}

scope.onmessage = (event: MessageEvent) => {
  const msg = event.data as Init | Ask
  if ('type' in msg && msg.type === 'init') {
    init = msg
    void begin(msg).catch(() => {}) // the call that follows reports the failure
    return
  }
  void work(msg as Ask)
}
