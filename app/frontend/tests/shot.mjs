// Opens the UI over the mock in the installed Edge and takes pictures.
// node tests/shot.mjs <folder> [part of a view name][:sizes and themes, such as sl,md]
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { createServer } from 'vite'

const [folder, only = ''] = process.argv.slice(2)
const server = await createServer({ server: { port: 5212, hmr: false, watch: null }, logLevel: 'error' })
await server.listen()
const base = server.resolvedUrls.local[0]
mkdirSync(folder, { recursive: true })
const browser = await chromium.launch({ channel: 'msedge' })
const NOW = new Date('2026-12-24T06:17:00Z')

const sizes = { s: [960, 640], m: [1280, 820], l: [1920, 1080] }
const nav = (page, name) => page.getByRole('navigation').getByRole('button', { name }).click()
const library = async (page, side = 0) => {
  const button = page.locator(`.topbar [data-opener="${side}"]`)
  if (await button.getAttribute('aria-expanded') === 'false') await button.click()
}
const pick = async (page, name, side = 0) => { await library(page, side); await page.locator('aside li button.open', { hasText: name }).click() }
const open = async (page, name) => { await nav(page, 'ดวงกำเนิด'); await pick(page, name) }
const detail = async (page, name) => {
  await page.waitForTimeout(400) // the chart is there and the library has gone
  await page.locator('[data-detail]').click()
  await page.locator('[data-screen=detail]').getByRole('radio', { name, exact: true }).check({ force: true })
}
const tab = (page, name) => page.locator('.panel').getByRole('radio', { name, exact: true }).check({ force: true })
const options = (page) => page.locator('.topbar').getByRole('button', { name: 'ตัวเลือก' }).click()
const look = async (page, name) => { await options(page); await page.getByRole('menuitemradio', { name, exact: true }).click() }
const leaf = (page, key) => page.locator(`[data-division=${key}]`).click()

const views = {
  sky: async (page) => { await nav(page, 'ดาวจร'); await library(page); await page.getByRole('button', { name: 'ดาวจรอย่างเดียว', exact: true }).click() },
  skyfull: async (page) => { await views.sky(page); await look(page, 'เต็ม') },
  transit: async (page) => { await open(page, 'ตัวอย่าง ก'); await nav(page, 'ดาวจร') },
  transitfull: async (page) => { await views.transit(page); await look(page, 'เต็ม') },
  transitwide: async (page) => { await views.transit(page); await page.locator('[data-panel]').click() },
  when: async (page) => { await views.transit(page); await page.locator('[data-shown]').click() },
  events: async (page) => { await views.transit(page); await tab(page, 'เหตุการณ์') },
  skyaspects: async (page) => { await views.transit(page); await tab(page, 'มุม') },
  search: async (page) => {
    await views.transit(page)
    await tab(page, 'ค้นหา')
    await page.getByRole('button', { name: 'เริ่มค้นหา' }).click()
    await page.getByText(/^พบ \d+ เหตุการณ์/).waitFor()
  },
  library: async (page) => { await open(page, 'ตัวอย่าง ก'); await library(page) },
  natal: async (page) => open(page, 'ตัวอย่าง ก'),
  natalfull: async (page) => { await open(page, 'ตัวอย่าง ก'); await look(page, 'เต็ม') },
  options: async (page) => { await open(page, 'ตัวอย่าง ก'); await options(page) },
  picked: async (page) => { await open(page, 'ตัวอย่าง ก'); await page.waitForTimeout(400); await page.locator('[data-badge=nMars]').click() },
  lagna: async (page) => { await open(page, 'ตัวอย่าง ก'); await page.waitForTimeout(400); await page.locator('[data-badge=nLagna]').click() },
  detail: async (page) => { await open(page, 'ตัวอย่าง ก'); await detail(page, 'ดาว') },
  crowd: async (page) => open(page, 'ดาวรวมกลุ่ม'),
  long: async (page) => open(page, 'ปิ่น'),
  aspects: async (page) => { await open(page, 'ตัวอย่าง ก'); await detail(page, 'มุม') },
  houses: async (page) => { await open(page, 'ตัวอย่าง ก'); await detail(page, 'เรือน') },
  yogas: async (page) => { await open(page, 'ตัวอย่าง ก'); await detail(page, 'โยค') },
  dasha: async (page) => { await open(page, 'ตัวอย่าง ก'); await detail(page, 'ทศา'); await page.locator('.period').nth(1).click() },
  empty: async () => {},
  unsaved: async (page) => {
    await open(page, 'ตัวอย่าง ก')
    await page.locator('.topbar').getByRole('button', { name: 'แก้ไข' }).click()
    await page.locator('dialog').getByRole('spinbutton', { name: 'ชั่วโมง' }).press('ArrowUp')
    await page.waitForTimeout(400)
    await page.locator('dialog').getByRole('button', { name: 'ดูอย่างเดียว' }).click()
  },
  sheet: async (page) => { await page.locator('.topbar').getByRole('button', { name: 'ดวงใหม่' }).click(); await page.locator('dialog canvas.over').waitFor() },
  sheetplace: async (page) => {
    await views.sheet(page)
    await page.getByRole('button', { name: 'เหนือ' }).click()
    await page.getByRole('option', { name: 'เชียงใหม่', exact: true }).click()
    await page.waitForTimeout(700)
  },
  sheetfind: async (page) => { await views.sheet(page); await page.locator('[data-field=place-search]').fill('เฉลิม'); await page.getByText('GeoNames').waitFor() },
  sheetmanual: async (page) => { await views.sheet(page); await page.getByRole('radio', { name: 'พิกัด' }).check({ force: true }); await page.locator('[data-field=lat]').fill('95') },
  pair: async (page) => {
    await open(page, 'ตัวอย่าง ก')
    await nav(page, 'สมพงษ์')
    await pick(page, 'ปิ่น', 1)
    await page.locator('.rule').first().waitFor()
  },
  pairone: async (page) => { await open(page, 'ตัวอย่าง ก'); await nav(page, 'สมพงษ์') },
  pairnavamsa: async (page) => { await views.pair(page); await page.locator('[data-screen=pair]').getByRole('radio', { name: 'นวางค์จักร' }).check() },
  pairempty: async (page) => { await open(page, 'ตัวอย่าง ก'); await nav(page, 'สมพงษ์'); await library(page, 1) },
  taksa: async (page) => { await open(page, 'ตัวอย่าง ข'); await leaf(page, 'taksa'); await page.getByRole('button', { name: 'อายุปัจจุบัน' }).click() },
  taksaplace: async (page) => { await views.taksa(page); await page.locator('[data-row=กาลกิณี]').click() },
  taksaname: async (page) => { await open(page, 'ตัวอย่าง ข'); await leaf(page, 'taksa'); await tab(page, 'ตรวจชื่อ') },
  menu: async (page) => page.getByRole('button', { name: 'เมนูเพิ่มเติม' }).click(),
  import: async (page) => {
    await views.menu(page)
    await page.getByRole('button', { name: 'นำเข้าจากโปรแกรมเดิม' }).click()
    await page.getByRole('button', { name: 'นำเข้า', exact: true }).click()
    await page.getByText('มีอยู่แล้ว').waitFor()
  },
  update: async (page) => { await page.getByRole('button', { name: /^มีรุ่นใหม่/ }).click(); await page.locator('[data-update]').waitFor() },
  about: async (page) => { await page.locator('header .version').click(); await page.getByText('ใช้รุ่นล่าสุดแล้ว').waitFor() },
  damaged: async (page) => page.getByRole('heading', { name: 'ไฟล์คลังดวงเสียหาย' }).waitFor(),
  remove: async (page) => { await library(page); await page.locator('aside li').first().hover(); await page.getByRole('button', { name: /^ลบ/ }).first().click() },
  preview: async (page) => {
    await open(page, 'ตัวอย่าง ก')
    await options(page)
    await page.getByRole('menuitem', { name: 'ส่งออก' }).click()
    await page.locator('[data-sheets]').waitFor()
  },
  previewscan: async (page) => {
    await views.search(page)
    await page.locator('.panel').getByRole('button', { name: 'ส่งออก' }).click()
    await page.locator('[data-sheets]').waitFor()
    await page.getByRole('button', { name: 'หน้าถัดไป' }).click()
  },
  previewtext: async (page) => {
    await views.preview(page)
    await page.locator('dialog').getByRole('radio', { name: 'Markdown' }).check({ force: true })
    await page.locator('dialog pre').waitFor()
  },
  export: async (page) => {
    await views.preview(page)
    await page.locator('[data-run]').click()
    await page.getByText('ส่งออกเรียบร้อย').waitFor()
  },
}
/** Views that need the mock to behave in another way. */
const queries = { damaged: '?library=damaged', update: '?update=new', empty: '?empty' }

const problems = []
const jobs = []
for (const [name, act] of Object.entries(views)) {
  if (!only.split(':')[0].split(',').some((part) => name.includes(part))) continue
  for (const [key, [width, height]] of Object.entries(sizes)) {
    for (const theme of ['light', 'dark']) {
      if (only.includes(':') && !only.split(':')[1].split(',').includes(key + theme[0])) continue
      jobs.push(async () => {
        const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme, locale: 'th-TH', timezoneId: 'America/Los_Angeles' })
        const page = await context.newPage()
        page.setDefaultTimeout(8000)
        page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/^Blocked script execution in 'about:(srcdoc|blank)'/.test(m.text())) problems.push(`${name} ${key}: ${m.text()}`) })
        page.on('pageerror', (e) => problems.push(`${name} ${key}: ${e.stack}`))
        try {
          await page.clock.install({ time: NOW })
          await page.goto(base + (queries[name] ?? ''))
          await page.locator('header').waitFor()
          await page.waitForTimeout(300)
          await act(page)
          await page.evaluate(() => document.fonts.ready)
          await page.waitForTimeout(1100) // everything has arrived where it belongs
          const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
          if (wide > 0) problems.push(`${name} ${key}: ${wide}px too wide`)
        } catch (e) {
          problems.push(`${name} ${key}: ${e.message.split('\n')[0]}`)
        }
        await page.screenshot({ path: `${folder}/${name}-${key}-${theme}.png` })
        await context.close()
      })
    }
  }
}
await Promise.all([1, 2, 3, 4].map(async () => { for (let next; (next = jobs.shift());) await next() }))
await browser.close()
await server.close()
console.log(problems.length ? problems.join('\n') : 'no problems')
process.exit(problems.length ? 1 : 0)
