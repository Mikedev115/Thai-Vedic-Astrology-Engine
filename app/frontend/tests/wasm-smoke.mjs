// Runs the WebAssembly calculation core in the installed Edge, through a small
// local server that serves app/build/bin/wasm.
// Build first: powershell -ExecutionPolicy Bypass -File app\build-wasm.ps1
// npm run wasm-smoke  (or: node app/frontend/tests/wasm-smoke.mjs)
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const here = dirname(fileURLToPath(import.meta.url))
const wasmDir = resolve(here, '../../build/bin/wasm')
const wasmFile = join(wasmDir, 'astro.wasm')
const execFile = join(wasmDir, 'wasm_exec.js')
for (const file of [wasmFile, execFile]) {
  if (!existsSync(file)) {
    console.error(`missing ${file}: run powershell -ExecutionPolicy Bypass -File app\\build-wasm.ps1 first`)
    process.exit(1)
  }
}

const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname
  try {
    if (path === '/' || path === '/wasm-smoke.html') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      res.end(await readFile(join(here, 'wasm-smoke.html')))
    } else if (path === '/wasm_exec.js') {
      res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' })
      res.end(await readFile(execFile))
    } else if (path === '/astro.wasm') {
      res.writeHead(200, { 'content-type': 'application/wasm' })
      res.end(await readFile(wasmFile))
    } else if (path === '/favicon.ico') {
      res.writeHead(204)
      res.end()
    } else {
      res.writeHead(404)
      res.end('not found')
    }
  } catch (e) {
    res.writeHead(500)
    res.end(String(e))
  }
})
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
const base = `http://127.0.0.1:${server.address().port}/`

const browser = await chromium.launch({ channel: 'msedge' })
let failed = 0

async function step(name, act) {
  try {
    await act()
    console.log(`ok    ${name}`)
  } catch (e) {
    failed++
    console.log(`FAIL  ${name}\n${e.stack}`)
  }
}

const birth = {
  id: 0, name: 'สมชาย กล้าทดสอบ', year: 1988, month: 3, day: 10, hour: 6, minute: 30,
  lat: 16.2067, lon: 104.555, place: 'เลิงนกทา', timezone: 'Asia/Bangkok',
}

const context = await browser.newContext({ timezoneId: 'America/Los_Angeles' })
const page = await context.newPage()
page.setDefaultTimeout(15000)
const noise = []
page.on('pageerror', (e) => noise.push(e.message))
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && noise.push(m.text()))

let call
let scanResult
try {
  await page.goto(base)
  await page.evaluate(() => globalThis.astroReady)
  call = async (method, args = []) => {
    const text = await page.evaluate(
      ([m, a]) => globalThis.astro.call(m, a),
      [method, JSON.stringify(args)],
    )
    assert.equal(typeof text, 'string', `${method} returned a string`)
    return JSON.parse(text)
  }

  await step('Names', async () => {
    const r = await call('Names')
    assert.equal(r.ok, true, JSON.stringify(r))
    const n = r.value
    assert.equal(n.signs.length, 12)
    assert.equal(n.houses.length, 12)
    assert.equal(n.nakshatras.length, 27)
    assert.equal(n.rerks.length, 9)
    for (const body of ['Lagna', 'Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu', 'Uranus']) {
      assert.ok(n.bodies[body], `body ${body} has a name`)
    }
    assert.equal(n.numerals.Lagna, 'ลั')
  })

  await step('Read', async () => {
    const r = await call('Read', [birth])
    assert.equal(r.ok, true, JSON.stringify(r))
    assert.equal(r.value.chart.birth.name, birth.name)
    assert.equal(r.value.chart.d1.placements.length, 11)
    assert.ok(r.value.rows.length > 0, 'rows is not empty')
  })

  await step('ZoneOffsets', async () => {
    const r = await call('ZoneOffsets', ['Asia/Bangkok'])
    assert.equal(r.ok, true, JSON.stringify(r))
    assert.ok(Array.isArray(r.value) && r.value.length >= 1, 'at least one offset')
  })

  await step('Scan with progress', async () => {
    const result = await page.evaluate(async (b) => {
      const seen = []
      const listener = (v) => seen.push(v)
      globalThis.astro.on('scan:progress', listener)
      const text = await globalThis.astro.call('Scan', JSON.stringify([{
        natal: b,
        from: '2026-12-24T02:30:00Z',
        to: '2027-02-24T02:30:00.000Z',
        bodies: ['Sun', 'Mercury'],
      }]))
      globalThis.astro.off('scan:progress', listener)
      return { reply: JSON.parse(text), seen }
    }, birth)
    assert.equal(result.reply.ok, true, JSON.stringify(result.reply))
    assert.ok(result.reply.value.events.length > 0, 'events found')
    scanResult = result.reply.value
    assert.ok(result.seen.length > 0, 'progress was emitted')
    assert.ok(result.seen.every((v) => v >= 0 && v <= 1), 'progress is 0..1')
    assert.equal(result.seen.at(-1), 1)
  })

  await step('Scan cancel', async () => {
    const result = await page.evaluate(async (b) => {
      // The calculation runs on the one Go thread, so the JS timer that would
      // set up a later click cannot fire during it: cancel from the progress
      // callback, which JS receives synchronously while the scan is running.
      let cancelled = false
      const listener = (v) => {
        if (!cancelled && v > 0 && v < 1) {
          cancelled = true
          globalThis.astro.cancel('Scan')
        }
      }
      globalThis.astro.on('scan:progress', listener)
      const text = await globalThis.astro.call('Scan', JSON.stringify([{
        natal: b,
        from: '2015-01-01T00:00:00Z',
        to: '2035-01-01T00:00:00Z',
        bodies: ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu', 'Uranus'],
      }]))
      globalThis.astro.off('scan:progress', listener)
      return JSON.parse(text)
    }, birth)
    assert.equal(result.ok, false)
    assert.equal(result.error, 'ยกเลิกแล้ว')
  })

  await step('Scan cancel from timer', async () => {
    const result = await page.evaluate(async (b) => {
      const call = globalThis.astro.call('Scan', JSON.stringify([{
        natal: b,
        from: '2015-01-01T00:00:00Z',
        to: '2035-01-01T00:00:00Z',
        bodies: ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu', 'Uranus'],
      }]))
      setTimeout(() => globalThis.astro.cancel('Scan'), 20)
      return JSON.parse(await call)
    }, birth)
    assert.equal(result.ok, false)
    assert.equal(result.error, 'ยกเลิกแล้ว')
  })

  await step('ExportContent md', async () => {
    const r = await call('ExportContent', [{ report: 'natal', format: 'md', a: birth, options: {} }])
    assert.equal(r.ok, true, JSON.stringify(r))
    assert.equal(r.value.mimeType, 'text/markdown; charset=utf-8')
    assert.ok(r.value.name.endsWith('.md'), r.value.name)
    assert.ok(typeof r.value.data === 'string' && r.value.data.length > 0, 'data is not empty')
    const text = Buffer.from(r.value.data, 'base64').toString('utf8')
    assert.ok(text.includes(birth.name), 'the file holds the name')
  })

  await step('ExportContent ics', async () => {
    assert.ok(scanResult, 'a scan result from the earlier step')
    const r = await call('ExportContent', [{ report: 'scan', format: 'ics', scan: scanResult, options: {} }])
    assert.equal(r.ok, true, JSON.stringify(r))
    assert.equal(r.value.mimeType, 'text/calendar; charset=utf-8')
    assert.ok(r.value.name.endsWith('.ics'), r.value.name)
    const text = Buffer.from(r.value.data, 'base64').toString('utf8')
    assert.ok(text.startsWith('BEGIN:VCALENDAR'))
  })

  await step('ExportContent empty ics', async () => {
    const r = await call('ExportContent', [{ report: 'scan', format: 'ics', scan: {}, options: {} }])
    assert.equal(r.ok, false)
    assert.ok(r.error.includes('ไม่มีเหตุการณ์'), r.error)
  })

  await step('bad method', async () => {
    const r = await call('NoSuchMethod', [])
    assert.equal(r.ok, false)
    assert.equal(r.error, 'เกิดข้อผิดพลาดในโปรแกรม กรุณาลองใหม่อีกครั้ง')
  })

  await step('bad time', async () => {
    const r = await call('SkyAt', ['not-a-time'])
    assert.equal(r.ok, false)
    assert.equal(r.error, 'วันที่หรือเวลาไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง')
  })

  await step('console is quiet', async () => {
    assert.deepEqual(noise, [])
  })
} catch (e) {
  failed++
  console.log(`FAIL  setup\n${e.stack}`)
} finally {
  await context.close()
  await browser.close()
  server.close()
}

console.log(failed ? `${failed} failed` : 'all passed')
process.exitCode = failed ? 1 : 0
