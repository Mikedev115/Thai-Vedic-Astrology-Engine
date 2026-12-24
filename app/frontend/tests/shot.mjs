// Opens the UI over the mock in the installed Edge and takes pictures.
// node tests/shot.mjs <folder> [part of a view name][:sizes and themes, such as sl,md]
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { createServer } from 'vite'

const [folder, only = ''] = process.argv.slice(2)
const server = await createServer({ server: { port: 5212 }, logLevel: 'error' })
await server.listen()
const base = server.resolvedUrls.local[0]
mkdirSync(folder, { recursive: true })
const browser = await chromium.launch({ channel: 'msedge' })
const NOW = new Date('2026-12-24T06:17:00Z')

const sizes = { s: [960, 640], m: [1440, 900], l: [1920, 1080] }
const visible = (page) => page.locator('[data-screen]:not([hidden])')
const nav = (page, name) => page.getByRole('navigation').getByRole('button', { name }).click()
const open = async (page, name) => {
  await nav(page, 'คลังดวง')
  await visible(page).getByRole('button', { name }).first().click()
  await visible(page).locator('table').first().waitFor()
}

const views = {
  start: async () => {},
  update: async (page) => {
    await visible(page).getByLabel('วันที่').fill('5')
    await page.locator('header .version').click()
    await page.locator('[data-update]').waitFor()
  },
  form: async (page) => {
    const s = visible(page)
    await s.getByLabel('ชื่อ', { exact: true }).fill('ตัวอย่าง')
    await s.getByLabel('วันที่').fill('31')
    await s.getByLabel('เดือน').selectOption('2')
    await s.getByLabel('ปี พ.ศ.').fill('1992')
    await s.getByLabel('ชั่วโมง').fill('25')
    await s.getByRole('button', { name: 'คำนวณดวง' }).click()
    await s.getByLabel('สถานที่เกิด').fill('เมือง')
    await page.waitForTimeout(300)
  },
  natal: async (page) => open(page, /ตัวอย่าง ก/),
  picked: async (page) => {
    await open(page, /ตัวอย่าง ก/)
    await page.locator('[data-badge="nMars"]').click()
  },
  crowd: async (page) => open(page, /ดาวรวมกลุ่ม/),
  long: async (page) => { await open(page, /ปิ่น/); await visible(page).getByRole('button', { name: 'แก้ไขข้อมูลเกิด' }).click() },
  compare: async (page) => {
    await nav(page, 'ดวงสมพงษ์')
    const pick = visible(page).locator('section.tile')
    await pick.nth(0).getByRole('button', { name: /ตัวอย่าง ก/ }).click()
    await pick.nth(1).getByRole('button', { name: /ปิ่น/ }).click()
    await visible(page).locator('table').first().waitFor()
  },
  pickers: async (page) => {
    await nav(page, 'ดวงสมพงษ์')
    await page.waitForTimeout(300)
    await visible(page).getByRole('radio', { name: 'กรอกเอง' }).nth(1).click()
  },
  transit: async (page) => { await open(page, /ตัวอย่าง ก/); await nav(page, 'ดาวจร'); await visible(page).locator('table').first().waitFor() },
  transitcrowd: async (page) => {
    await open(page, /ดาวรวมกลุ่ม/); await nav(page, 'ดาวจร')
    await visible(page).locator('table').first().waitFor()
    const f = visible(page).locator('fieldset:has([data-part=year])').first()
    await f.locator('[data-part=year]').fill('2505'); await f.locator('[data-part=month]').selectOption('2'); await f.locator('[data-part=day]').fill('5')
    await page.waitForTimeout(500)
  },
  scan: async (page) => {
    await open(page, /ตัวอย่าง ก/); await nav(page, 'ดาวจร')
    await visible(page).getByRole('radio', { name: 'ค้นหาเหตุการณ์' }).click()
    await visible(page).getByRole('button', { name: 'เริ่มค้นหา' }).click()
    await visible(page).getByText(/^พบ/).waitFor()
  },
  taksa: async (page) => { await open(page, /ตัวอย่าง ข/); await nav(page, 'ทักษา'); await page.waitForTimeout(400) },
  library: async (page) => {
    await nav(page, 'คลังดวง')
    await visible(page).getByRole('button', { name: /ค้นหาข้อมูลเดิม/ }).click()
    await visible(page).getByRole('button', { name: 'นำเข้า', exact: true }).click()
    await visible(page).getByText('มีอยู่แล้ว').waitFor()
  },
  damaged: async (page) => {
    await nav(page, 'คลังดวง')
    await visible(page).getByRole('heading', { name: 'ไฟล์คลังดวงเสียหาย' }).waitFor()
  },
  damagedask: async (page) => { await views.damaged(page); await visible(page).getByRole('button', { name: /^เก็บไฟล์เดิม/ }).click() },
  damagedkept: async (page) => {
    await views.damagedask(page)
    await page.getByRole('dialog').getByRole('button', { name: 'เริ่มคลังใหม่' }).click()
    await visible(page).getByRole('heading', { name: 'เริ่มคลังดวงใหม่แล้ว' }).waitFor()
  },
  unsaved: async (page) => {
    await open(page, /ตัวอย่าง ก/)
    await visible(page).getByRole('button', { name: 'แก้ไขข้อมูลเกิด' }).click()
    await visible(page).locator('[data-field=hour]').fill('9')
    await visible(page).getByRole('button', { name: 'คำนวณดวง' }).click()
    await visible(page).getByText('เวลา 09:20 น.').waitFor()
    await page.evaluate(() => { window.mockLibrary.state = 'readonly' })
    await visible(page).locator('[data-save]').click()
    await visible(page).getByRole('heading', { name: 'ไฟล์คลังดวงเขียนไม่ได้' }).waitFor()
  },
  gone: async (page) => {
    await views.compare(page)
    await nav(page, 'คลังดวง')
    await visible(page).getByRole('button', { name: 'ลบ ตัวอย่าง ก' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'ลบดวง' }).click()
    await nav(page, 'ดวงสมพงษ์')
    await visible(page).getByText(/ถูกลบออกจากคลังแล้ว/).waitFor()
  },
  wrongdate: async (page) => {
    await open(page, /ตัวอย่าง ก/); await nav(page, 'ดาวจร')
    await visible(page).getByRole('radio', { name: 'ค้นหาเหตุการณ์' }).click()
    await visible(page).locator('.period [data-part=day]').first().fill('31')
    await visible(page).locator('.period [data-part=month]').first().selectOption('2')
    await visible(page).locator('h1').click()
  },
  wrongtransit: async (page) => {
    await views.transit(page)
    await visible(page).locator('[data-part=day]').first().fill('32')
    await visible(page).locator('h1').click()
  },
  places: async (page) => {
    await visible(page).getByLabel('สถานที่เกิด').fill('เฉลิม')
    await visible(page).locator('[role=option]').first().waitFor()
  },
  exporting: async (page) => {
    await open(page, /ตัวอย่าง ก/)
    await visible(page).getByRole('button', { name: 'ส่งออก' }).click()
    await page.locator('[data-run]').click()
    await page.getByText(/^กำลังส่งออก… เลือก/).waitFor()
    await page.keyboard.press('Escape')
  },
  remove: async (page) => { await nav(page, 'คลังดวง'); await visible(page).getByRole('button', { name: /^ลบ/ }).first().click() },
  export: async (page) => {
    await open(page, /ตัวอย่าง ก/)
    await visible(page).getByRole('button', { name: 'ส่งออก' }).click()
    await page.locator('[data-run]').click()
    await page.getByText('ส่งออกเรียบร้อย').waitFor()
  },
}

/** Views that need the mock to behave in another way. */
const queries = { damaged: '?library=damaged', damagedask: '?library=damaged', damagedkept: '?library=damaged', exporting: '?export=long', update: '?update=new' }
const dialogs = ['remove', 'export', 'exporting', 'damagedask', 'places', 'update']

const problems = []
for (const [name, act] of Object.entries(views)) {
  if (!name.includes(only.split(':')[0])) continue
  for (const [key, [width, height]] of Object.entries(sizes)) {
    for (const theme of ['light', 'dark']) {
      if (only.includes(':') && !only.split(':')[1].split(',').includes(key + theme[0])) continue
      const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme, locale: 'th-TH', timezoneId: 'America/Los_Angeles' })
      const page = await context.newPage()
      page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) problems.push(`${name} ${key}: ${m.text()}`) })
      page.on('pageerror', (e) => problems.push(`${name} ${key}: ${e.stack}`))
      await page.clock.setFixedTime(NOW)
      await page.goto(base + (queries[name] ?? ''))
      await visible(page).waitFor()
      await act(page)
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(350)
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      if (wide > 0) problems.push(`${name} ${key}: scrolls sideways by ${wide}px`)
      await page.screenshot({ path: `${folder}/${name}-${width}-${theme}.png`, fullPage: !dialogs.includes(name) })
      await context.close()
    }
  }
}
await browser.close()
await server.close()
console.log(problems.length ? problems.join('\n') : 'no console errors, no sideways scrolling')
