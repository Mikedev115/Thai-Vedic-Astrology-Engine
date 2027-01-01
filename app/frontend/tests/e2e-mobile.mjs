// Clicks through the built Android page (app/build/bin/mobile) with the real wasm engine,
// at the size of a phone. npm run e2e:mobile
//
// Without that folder it says so and stops: step 8 builds it.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdir, readFile, stat } from 'node:fs/promises'
import { dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '../../build/bin/mobile')
const shots = join(here, 'screens')

try {
  await stat(join(root, 'index.html'))
  await stat(join(root, 'astro.wasm'))
} catch {
  console.log('ข้าม: ยังไม่มี build มือถือที่ app/build/bin/mobile (astro.wasm + index.html)')
  process.exit(0)
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.wasm': 'application/wasm',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  '.tsv': 'text/tab-separated-values; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', 'http://localhost')
    let path = decodeURIComponent(url.pathname).replace(/^[/\\]+/, '')
    if (!path) path = 'index.html'
    let file = resolve(root, path)
    if (file !== root && !file.startsWith(root + sep)) {
      res.writeHead(403)
      res.end('forbidden')
      return
    }
    try {
      if ((await stat(file)).isDirectory()) file = join(file, 'index.html')
    } catch {
      // unknown routes fall back to the page, as a single-page app does
    }
    let data
    try {
      data = await readFile(file)
    } catch {
      file = join(root, 'index.html')
      data = await readFile(file)
    }
    res.writeHead(200, { 'content-type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream' })
    res.end(data)
  } catch (e) {
    res.writeHead(404)
    res.end(String(e))
  }
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
const base = `http://127.0.0.1:${server.address().port}/`
await mkdir(shots, { recursive: true })

const browser = await chromium.launch({ channel: 'msedge' })
const context = await browser.newContext({
  viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3,
  locale: 'th-TH', timezoneId: 'Asia/Bangkok', acceptDownloads: true, colorScheme: 'light',
})
const page = await context.newPage()
page.setDefaultTimeout(20000)
const noise = []
page.on('pageerror', (e) => noise.push(e.message))
page.on('console', (m) => { if (m.type() === 'error') noise.push(m.text()) })

const dialog = () => page.getByRole('dialog')
const topbar = () => page.locator('.topbar')
const nav = (text) => page.getByRole('navigation').getByRole('button', { name: text }).click()
const library = () => page.locator('aside')
const opener = (side = 0) => page.locator(`.topbar [data-opener="${side}"]`)
const radio = (text) => page.getByRole('radio', { name: text, exact: true }).check({ force: true })
const heading = (person) => page.locator('.topbar').getByRole('heading', { level: 1, name: person })

async function fits(label) {
  const over = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth)
  assert.ok(over <= 1, `${label}: the page is ${over}px wider than the screen`)
}

async function buttons(label) {
  const small = await page.evaluate(() => {
    const out = []
    const all = document.querySelectorAll('.topbar button, nav button, .thumbs button, .dock .tool, .dock .pill, .dock .when, section.panel button.pill, section.panel .tabs label, aside button.tool, aside button.open, dialog button.pill, dialog .checks label')
    for (const el of all) {
      const style = getComputedStyle(el)
      if (style.display === 'none' || style.visibility === 'hidden') continue
      const r = el.getBoundingClientRect()
      if (!r.width || !r.height) continue
      if (r.height < 43.5) out.push(`${el.getAttribute('aria-label') || el.textContent.trim().slice(0, 30)}: ${Math.round(r.height)}px`)
    }
    return out
  })
  assert.deepEqual(small, [], `${label}: touch targets are at least 44px high`)
}

async function headFits(label) {
  const bad = await page.evaluate(() => {
    const out = []
    const header = document.querySelector('header')
    const shown = [...header.querySelectorAll('button')].filter((el) => {
      const style = getComputedStyle(el)
      const r = el.getBoundingClientRect()
      return style.display !== 'none' && style.visibility !== 'hidden' && r.width > 0 && r.height > 0
    })
    const boxes = []
    for (const el of shown) {
      const name = (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ')
      const r = el.getBoundingClientRect()
      if (r.left < -0.5 || r.right > innerWidth + 0.5) out.push(`${name}: runs off the screen`)
      if (innerWidth <= 760 && (r.height < 43.5 || r.width < 43.5)) out.push(`${name}: ${Math.round(r.width)}×${Math.round(r.height)}px, under 44px`)
      if (el.scrollWidth > el.clientWidth + 1) out.push(`${name}: wider than its button`)
      const rows = new Set()
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const parent = node.parentElement
        if (!node.textContent.trim() || !parent || !parent.checkVisibility()) continue
        const range = document.createRange()
        range.selectNodeContents(node)
        for (const part of range.getClientRects()) if (part.width > 0.5) rows.add(Math.round(part.top))
      }
      if (rows.size > 1) out.push(`${name}: wraps onto ${rows.size} lines`)
      for (const b of boxes) {
        if (Math.min(r.right, b.right) - Math.max(r.left, b.left) > 1 && Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > 1) out.push(`${name} overlaps ${b.name}`)
      }
      boxes.push({ name, left: r.left, right: r.right, top: r.top, bottom: r.bottom })
    }
    return out
  })
  assert.deepEqual(bad, [], `${label}: the header fits the screen, every name on one line`)
}

/** Below the top bar: the chart's name and its birth date and time read whole; only the place may give way. */
async function birthFits(label) {
  const bad = await page.evaluate(() => {
    const out = []
    for (const who of document.querySelectorAll('.topbar .who')) {
      const cut = (el) => el.scrollWidth > el.clientWidth + 1
      const name = who.querySelector('b')
      if (name && cut(name)) out.push(`name "${name.textContent.trim()}" is cut`)
      const small = who.querySelector('small')
      if (!small || !small.checkVisibility()) continue
      const when = who.querySelector('.short')
      if (when && cut(when)) out.push(`"${when.textContent.trim()}" is cut`)
      const place = who.querySelector('.place')
      if (place && place.clientWidth <= 0) out.push('no room left for the place')
    }
    return out
  })
  assert.deepEqual(bad, [], `${label}: the name and the birth date and time read whole`)
}

async function dialogFits(label) {
  const box = await page.evaluate(() => {
    const el = document.querySelector('dialog[open]')
    if (!el) return null
    const r = el.getBoundingClientRect()
    return {
      left: r.left, top: r.top, right: r.right, bottom: r.bottom,
      scrollWidth: el.scrollWidth, clientWidth: el.clientWidth,
      doc: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth,
    }
  })
  assert.ok(box, `${label}: a dialog is open`)
  assert.ok(box.doc <= 1, `${label}: the page scrolls sideways by ${box.doc}px`)
  assert.ok(box.left >= -1 && box.top >= -1 && box.right <= (await page.evaluate(() => innerWidth)) + 1 && box.bottom <= (await page.evaluate(() => innerHeight)) + 1,
    `${label}: the dialog runs off the screen (${JSON.stringify(box)})`)
  assert.ok(box.scrollWidth <= box.clientWidth + 1, `${label}: the dialog scrolls sideways`)
}

async function shot(name) {
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.waitForTimeout(150)
  await page.screenshot({ path: join(shots, name) })
}

async function openLibrary(side = 0) {
  if (!(await library().evaluate((e) => e.classList.contains('drawn')).catch(() => false))) await opener(side).click()
  await page.locator('aside.drawn').waitFor()
  await page.evaluate(() => Promise.allSettled([...document.querySelectorAll('aside')].flatMap((e) => e.getAnimations().map((a) => a.finished))))
  return library()
}

async function closeLibrary() {
  if (await page.locator('aside.drawn').count()) await opener(0).click()
  await page.locator('aside.drawn').waitFor({ state: 'detached' }).catch(() => {})
}

let failed = 0
try {
  // 1. First start: no library yet.
  await page.goto(base)
  await heading(/./).waitFor({ timeout: 60000 })
  await opener(0).waitFor()
  const l0 = await openLibrary()
  await l0.getByText('ยังไม่มีดวงที่บันทึกไว้').waitFor()
  await closeLibrary()
  await fits('first start')
  await headFits('first start')
  for (const [w, h] of [[360, 740], [412, 915], [844, 390]]) {
    await page.setViewportSize({ width: w, height: h })
    await page.waitForTimeout(150)
    await headFits(`header ${w}×${h}`)
    await fits(`first start ${w}×${h}`)
  }
  // The more menu opens inside the screen, wherever its button sits.
  for (const [w, h] of [[360, 740], [390, 844]]) {
    await page.setViewportSize({ width: w, height: h })
    await page.locator('header').getByRole('button', { name: 'เมนูเพิ่มเติม' }).click()
    const box = page.locator('[popover]:popover-open')
    await box.waitFor()
    await box.evaluate((el) => Promise.allSettled(el.getAnimations().map((a) => a.finished)))
    const r = await box.boundingBox()
    assert.ok(r.x >= -1 && r.x + r.width <= w + 1 && r.y >= -1 && r.y + r.height <= h + 1, `more menu ${w}×${h}: inside the screen (${JSON.stringify(r)})`)
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.querySelector('[popover]:popover-open'))
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(150)
  await buttons('first start')

  // 2. A new chart through the sheet and the place picker.
  const lnew = await openLibrary()
  await lnew.getByRole('button', { name: 'ดวงใหม่', exact: true }).click()
  const sheet = dialog()
  await sheet.waitFor()
  await sheet.locator('[data-field=name]').fill('ทดสอบ มือถือ')
  await fits('birth sheet')
  await dialogFits('birth sheet')
  const provinces = sheet.getByRole('listbox', { name: 'จังหวัด' })
  await provinces.waitFor({ timeout: 30000 })
  await provinces.getByRole('option', { name: 'เชียงใหม่', exact: true }).click()
  const districts = sheet.getByRole('listbox', { name: 'อำเภอหรือเขต' })
  await districts.getByRole('option').first().click()
  await sheet.getByRole('button', { name: 'บันทึก', exact: true }).click()
  await sheet.waitFor({ state: 'detached', timeout: 60000 })
  await heading('ทดสอบ มือถือ').waitFor()
  const l1 = await openLibrary()
  await l1.getByText('บันทึกไว้ 1 ดวง').waitFor()
  await closeLibrary()
  await fits('natal')
  await birthFits('natal')
  for (const [w, h] of [[360, 740], [412, 915]]) {
    await page.setViewportSize({ width: w, height: h })
    await page.waitForTimeout(150)
    await birthFits(`natal ${w}×${h}`)
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(150)
  await buttons('natal')

  // 3. The three wheels and Taksa.
  for (const key of ['d3', 'd9']) {
    await page.locator(`[data-division=${key}]`).click()
    assert.equal(await page.locator(`[data-division=${key}]`).getAttribute('aria-pressed'), 'true', `${key} is chosen`)
  }
  await page.locator('[data-division=taksa]').click()
  await page.locator('[data-place]').first().waitFor()
  assert.equal(await page.locator('[data-place]').count(), 8, 'the eight places of Taksa')
  await fits('taksa')
  await page.locator('[data-division=d1]').click()
  await shot('mobile-natal.png')

  // 4. The sky: drag the ruler and play.
  await nav('ดาวจร')
  await heading('ทดสอบ มือถือ').waitFor()
  await page.locator('section.panel [data-row=Sun]').getByText(/เรือน/).waitFor({ timeout: 60000 })
  const shown = () => page.locator('.view.on [data-shown]').innerText()
  const before = await shown()
  const ruler = page.locator('canvas[role=slider]')
  await ruler.scrollIntoViewIfNeeded()
  const box = await ruler.boundingBox()
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (let i = 1; i <= 8; i++) await page.mouse.move(x + i * 12, y)
  await page.mouse.up()
  await page.waitForTimeout(400)
  await page.locator('.view.on [data-play]').click()
  await page.waitForTimeout(700)
  await page.locator('.view.on [data-play]').click()
  const moved = await shown()
  assert.notEqual(moved, before, 'the ruler and play moved the time')
  await page.waitForTimeout(300)
  assert.equal(await shown(), moved, 'stopped playing')
  await fits('sky')
  await buttons('sky')
  await shot('mobile-sky.png')

  // 5. Search the events of three months.
  await radio('ค้นหา')
  await page.locator('section.panel').getByRole('button', { name: '3 เดือน', exact: true }).click()
  await page.locator('section.panel').getByRole('button', { name: 'เริ่มค้นหา', exact: true }).click()
  await page.locator('section.panel').getByRole('heading', { name: /^พบ \d+ เหตุการณ์/ }).waitFor({ timeout: 180000 })
  await fits('search')

  // 6. A comparison with a typed second person.
  await nav('สมพงษ์')
  await page.locator('.topbar [data-opener="0"]').click()
  await page.locator('aside.drawn').waitFor()
  await page.locator('aside li button.open', { hasText: 'ทดสอบ มือถือ' }).click()
  await page.locator('[data-side="0"]').getByText('ทดสอบ มือถือ').first().waitFor()
  await page.locator('.topbar [data-opener="1"]').click()
  await page.locator('aside.drawn').waitFor()
  await page.locator('aside').getByRole('button', { name: 'กรอกเอง', exact: true }).click()
  const side = dialog()
  await side.waitFor()
  await side.locator('[data-field=name]').fill('คู่ทดสอบ')
  await side.getByRole('button', { name: 'ใช้ข้อมูลนี้', exact: true }).click()
  await side.waitFor({ state: 'detached', timeout: 60000 })
  await page.locator('section.panel .rule').first().waitFor({ timeout: 60000 })
  await fits('pair')
  await birthFits('pair')
  await buttons('pair')
  await shot('mobile-pair.png')

  // 7. Export Markdown: a download with the name Go gives the file, and the Android texts.
  await nav('ดวงกำเนิด')
  await heading('ทดสอบ มือถือ').waitFor()
  await topbar().getByRole('button', { name: 'ตัวเลือก', exact: true }).click()
  await page.getByRole('menuitem', { name: 'ส่งออก', exact: true }).click()
  const ex = dialog()
  await ex.waitFor()
  await ex.getByRole('radio', { name: 'PDF', exact: true }).check({ force: true })
  await ex.getByText(/หน้าพิมพ์ของ Android/).first().waitFor()
  for (const [w, h] of [[360, 740], [844, 390]]) {
    await page.setViewportSize({ width: w, height: h })
    await page.waitForTimeout(200)
    await dialogFits(`export dialog ${w}x${h}`)
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await ex.getByRole('radio', { name: 'Markdown', exact: true }).check({ force: true })
  await ex.locator('pre').waitFor({ timeout: 60000 })
  await fits('export dialog')
  await dialogFits('export dialog')
  await shot('mobile-export.png')
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 60000 }),
    ex.locator('[data-run]').click(),
  ])
  assert.equal(download.suggestedFilename(), 'ดวงกำเนิด ทดสอบ มือถือ.md')
  await ex.getByText('ส่งออกเรียบร้อย').waitFor()
  assert.equal((await ex.locator('.path').innerText()).trim(), 'ดวงกำเนิด ทดสอบ มือถือ.md')
  assert.equal(await ex.getByRole('button', { name: 'แสดงในโฟลเดอร์' }).count(), 0, 'no folder button on Android')
  await ex.getByRole('button', { name: 'แชร์/เปิดไฟล์', exact: true }).waitFor()
  await ex.getByRole('button', { name: 'แชร์/เปิดไฟล์', exact: true }).click()
  await page.waitForTimeout(150)
  assert.equal(await ex.getByRole('alert').count(), 0, 'sharing from a browser does not fail')
  await ex.getByRole('button', { name: 'ปิด', exact: true }).click()
  await ex.waitFor({ state: 'detached' })

  // 8. Reload: the library is still there and the chart opens again.
  await page.reload()
  await heading('ทดสอบ มือถือ').waitFor({ timeout: 60000 })
  const l2 = await openLibrary()
  await l2.getByText('บันทึกไว้ 1 ดวง').waitFor()
  await fits('library')
  await buttons('library')
  await shot('mobile-library.png')
  await closeLibrary()
  await shot('mobile-natal.png')
  await page.locator('header').getByRole('button', { name: 'โหมดมืด', exact: true }).click()
  await page.waitForTimeout(600)
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark')
  await shot('mobile-dark.png')
  await page.locator('header').getByRole('button', { name: 'โหมดสว่าง', exact: true }).click()
  await page.waitForTimeout(600)

  // 9. Delete it, and it is gone after another reload.
  const l3 = await openLibrary()
  await l3.getByRole('button', { name: 'ลบ ทดสอบ มือถือ', exact: true }).click()
  const ask = dialog()
  await ask.getByRole('button', { name: 'ลบดวง', exact: true }).click()
  await l3.getByText('ยังไม่มีดวงที่บันทึกไว้').waitFor()
  await closeLibrary()
  await page.reload()
  await heading(/./).waitFor({ timeout: 60000 })
  const l4 = await openLibrary()
  await l4.getByText('ยังไม่มีดวงที่บันทึกไว้').waitFor()
  await closeLibrary()

  assert.deepEqual(noise, [], 'console is quiet')
  console.log('ok    mobile')
} catch (e) {
  failed++
  console.error(e)
  await page.screenshot({ path: join(process.env.TEMP ?? '.', 'aetox-mobile-e2e-failed.png') }).catch(() => {})
} finally {
  await browser.close()
  server.close()
}
process.exit(failed ? 1 : 0)
