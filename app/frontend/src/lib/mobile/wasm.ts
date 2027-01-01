// Loads the Go engine built as WebAssembly and calls it through the page bridge.
// The contract is the one of app/wasm: astro.call(method, argsJSON) answers a JSON
// envelope {"ok":true,"value":...} or {"ok":false,"error":"..."}, and astro.on/off
// carries scan:progress.

export interface Astro {
  call(method: string, argsJSON: string): Promise<string>
  cancel(method: string): void
  on(event: string, fn: (value: number) => void): void
  off(event: string, fn: (value: number) => void): void
}

/** What wasm_exec.js puts at globalThis.Go. */
export interface Go {
  importObject: WebAssembly.Imports
  run(instance: WebAssembly.Instance): Promise<void>
}

interface Scope {
  Go?: new () => Go
  astro?: Astro
}

const scope = globalThis as unknown as Scope
const FAILED = 'เปิดส่วนคำนวณไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'

/** Where the page finds the Go loader and its module, beside index.html. */
export function engineUrls(): { exec: string; wasm: string } {
  const base = typeof document === 'undefined' ? 'http://localhost/' : document.baseURI
  return { exec: new URL('wasm_exec.js', base).href, wasm: new URL('astro.wasm', base).href }
}

/** Loads the module; streaming first, with a plain fetch because the MIME may be wrong. */
export async function instantiate(go: Go, wasmUrl: string): Promise<WebAssembly.Instance> {
  if (typeof WebAssembly.instantiateStreaming === 'function') {
    try {
      const result = await WebAssembly.instantiateStreaming(fetch(wasmUrl), go.importObject)
      return result.instance
    } catch {
      // The server may not send application/wasm; the bytes still load without streaming.
    }
  }
  const response = await fetch(wasmUrl)
  if (!response.ok) throw new Error(FAILED)
  const result = await WebAssembly.instantiate(await response.arrayBuffer(), go.importObject)
  return result.instance
}

/** Runs the Go program and waits until it installs globalThis.astro. go.run never settles while it serves. */
export async function engine(go: Go, wasmUrl: string): Promise<Astro> {
  const instance = await instantiate(go, wasmUrl)
  let dead: unknown
  try {
    void go.run(instance).catch((error: unknown) => { dead = error })
  } catch (error) {
    dead = error
  }
  for (let i = 0; i < 3000; i++) {
    if (scope.astro) return scope.astro
    if (dead) throw new Error(FAILED)
    await new Promise((done) => setTimeout(done, 10))
  }
  throw new Error(FAILED)
}

const scripts = new Set<string>()
function loadScript(url: string): Promise<void> {
  if (scripts.has(url)) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = url
    script.async = true
    script.onload = () => { scripts.add(url); resolve() }
    script.onerror = () => reject(new Error(FAILED))
    document.head.append(script)
  })
}

let loading: Promise<Astro> | undefined
let current: Astro | undefined
const waiting: { event: string; fn: (value: number) => void }[] = []

/** Loads the engine once; a failure is not kept, so that a retry can work. */
export function load(): Promise<Astro> {
  if (!loading) {
    loading = (async () => {
      const { exec, wasm } = engineUrls()
      await loadScript(exec)
      if (!scope.Go) throw new Error(FAILED)
      const astro = await engine(new scope.Go(), wasm)
      current = astro
      for (const w of waiting.splice(0)) astro.on(w.event, w.fn)
      return astro
    })().catch((error: unknown) => {
      loading = undefined
      throw error
    })
  }
  return loading
}

function bridge(): Astro | undefined {
  return current ?? scope.astro
}

/** Calls one method of the Go service: parameters in order, as one JSON array. */
export async function call<T>(method: string, ...args: unknown[]): Promise<T> {
  const astro = scope.astro ?? (await load())
  const raw = await astro.call(method, JSON.stringify(args))
  const box = JSON.parse(raw) as { ok: boolean; value?: T; error?: string }
  if (!box.ok) throw new Error(box.error || 'เกิดข้อผิดพลาดในโปรแกรม กรุณาลองใหม่อีกครั้ง')
  return box.value as T
}

/** Listens to an engine event; returns the function that stops listening. */
export function on(event: string, fn: (value: number) => void): () => void {
  const astro = bridge()
  if (astro) astro.on(event, fn)
  else waiting.push({ event, fn })
  return () => off(event, fn)
}

export function off(event: string, fn: (value: number) => void): void {
  const at = waiting.findIndex((w) => w.event === event && w.fn === fn)
  if (at >= 0) waiting.splice(at, 1)
  bridge()?.off(event, fn)
}

export function cancel(method: string): void {
  bridge()?.cancel(method)
}
