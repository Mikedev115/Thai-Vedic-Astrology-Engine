// Clicks through every feature over the mock, in the installed Edge.
// npm run e2e            all steps
// npm run e2e -- export  only the steps with this word in their name
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const NOW = new Date('2026-12-24T06:17:00Z')
const only = process.argv[2] ?? ''
const server = await createServer({ server: { port: 5211 }, logLevel: 'error' })
await server.listen()
const base = server.resolvedUrls.local[0]
const browser = await chromium.launch({ channel: 'msedge' })
let failed = 0

/** Plans one step in a fresh window. The computer is set to Los Angeles, to catch dates that depend on it. */
const steps = []
const step = (name, query, act, options = {}) => { if (name.includes(only)) steps.push(() => run(name, query, act, options)) }

async function run(name, query, act, options) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 820 }, timezoneId: 'America/Los_Angeles', ...options })
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  const noise = []
  page.on('pageerror', (e) => noise.push(e.message))
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && noise.push(m.text()))
  await page.clock.install({ time: NOW })
  try {
    await page.goto(base + query)
    const ui = {
      page,
      s: () => page.locator('[data-screen]:not([hidden])'),
      nav: (text) => page.getByRole('navigation').getByRole('button', { name: text }).click(),
      button: (text, exact = true) => page.locator('[data-screen]:not([hidden])').getByRole('button', { name: text, exact }),
      calls: (what) => page.evaluate((w) => window.mockCalls.filter((c) => c === w).length, what),
      radio: (text) => page.getByRole('radio', { name: text, exact: true }).check({ force: true }),
      async open(person) {
        await this.nav('คลังดวง')
        await this.s().locator('button.open', { hasText: person }).click()
        await this.s().getByRole('heading', { level: 1, name: person }).waitFor()
      },
    }
    await act(ui)
    assert.deepEqual(noise, [], 'console is quiet')
    console.log(`ok    ${name}`)
  } catch (e) {
    failed++
    console.log(`FAIL  ${name}\n${e.stack}\n${noise.join('\n')}`)
    await page.screenshot({ path: `${process.env.TEMP ?? '.'}/aetox-e2e-failed.png` })
  }
  await context.close()
}

const text = (locator) => locator.innerText()

/** Texts that are too small or too weak on their background. */
const unreadable = (page) => page.evaluate(() => {
  const rgb = (c) => c.match(/[\d.]+/g).map(Number)
  const light = ([r, g, b]) => [r, g, b].map((v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0)
  const out = []
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let n; (n = walk.nextNode());) {
    const e = n.parentElement
    if (!n.data.trim() || !e.checkVisibility() || e.closest('svg, .sr, script, style, option, .notice')) continue
    const style = getComputedStyle(e)
    if (parseFloat(style.fontSize) < 14) out.push(`${style.fontSize}: ${n.data}`)
    let back = e
    while (back && (rgb(getComputedStyle(back).backgroundColor)[3] ?? 1) === 0) back = back.parentElement
    const a = light(rgb(style.color)), b = light(back ? rgb(getComputedStyle(back).backgroundColor) : [255, 255, 255])
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
    if (ratio < 4.5) out.push(`contrast ${ratio.toFixed(2)}: ${n.data}`)
  }
  return out
})

step('birth form: first run, validation, calculate, save', '?empty', async (ui) => {
  const s = ui.s()
  await s.getByRole('heading', { name: 'เริ่มดวงใหม่' }).waitFor()
  await ui.button('คำนวณดวง').click()
  assert.equal(await s.locator('[aria-invalid=true]').count(), 6, 'every empty field complains')
  assert.equal(await ui.page.evaluate(() => document.activeElement.dataset.field), 'day', 'the first wrong field has the focus')
  assert.equal(await ui.calls('Read'), 0)

  await s.locator('[data-field=name]').fill('สมมติ ทดสอบ')
  await s.locator('[data-field=day]').pressSequentially('31')
  await s.locator('[data-field=month]').selectOption('2')
  await s.locator('[data-field=year]').fill('1992')
  await s.locator('[data-field=hour]').fill('8')
  await s.locator('[data-field=minute]').fill('20')
  await ui.button('คำนวณดวง').click()
  assert.equal(await ui.calls('Read'), 0, '31 February is never sent')
  await ui.button('เปลี่ยนเป็น พ.ศ. 2535').click()
  await s.getByText('กุมภาพันธ์ 2535 มี 29 วัน').waitFor()
  await s.locator('[data-field=day]').fill('25')
  await s.locator('[data-field=month]').selectOption('7')

  const place = s.getByRole('combobox', { name: 'สถานที่เกิด' })
  await place.pressSequentially('เชียงใหม่')
  await s.locator('[role=option]').first().waitFor()
  await place.press('ArrowDown')
  await place.press('ArrowDown')
  await place.press('ArrowUp')
  await place.press('Enter')
  assert.equal(await place.inputValue(), 'เมืองเชียงใหม่')
  assert.equal(await ui.calls('Read'), 0, 'Enter in the list only chooses')
  assert.equal(await ui.calls('PlacesOnline'), 0, 'nothing went online')
  await place.press('Enter')
  await s.getByRole('heading', { level: 1, name: 'สมมติ ทดสอบ' }).waitFor()
  assert.match(await text(s.locator('.lead')), /เสาร์ 25 กรกฎาคม 2535 เวลา 08:20 น\./)
  assert.equal(await ui.calls('SavePerson'), 0, 'calculating saves nothing')

  await s.locator('[data-save]').click()
  await s.locator('[data-save]:text("บันทึกแล้ว")').waitFor()
  assert.ok(await s.locator('[data-save]').isDisabled())
  await ui.page.locator('.notice.shown').waitFor()
  await ui.page.locator('.notice.shown').waitFor({ state: 'detached' })
  await ui.nav('คลังดวง')
  await ui.s().getByText('บันทึกไว้ 1 ดวง').waitFor()
})

step('birth form: manual coordinates and online search', '?empty', async (ui) => {
  const s = ui.s()
  for (const [field, value] of [['day', '15'], ['year', '2513'], ['hour', '14'], ['minute', '30']]) await s.locator(`[data-field=${field}]`).fill(value)
  await s.locator('[data-field=month]').selectOption('6')
  const place = s.getByRole('combobox', { name: 'สถานที่เกิด' })
  await place.fill('London')
  await s.getByText(/^ไม่พบอำเภอหรือเขตในไทย/).waitFor()
  await s.getByRole('button', { name: /ทางอินเทอร์เน็ต/ }).click()
  await s.getByText('© OpenStreetMap contributors').waitFor()
  await s.locator('[role=option]').first().click()
  await s.getByText('เลือกเขตเวลาของสถานที่นี้').waitFor()
  await place.fill('London')
  await s.getByRole('button', { name: /ทางอินเทอร์เน็ต/ }).click()
  await s.locator('[role=option]').nth(1).click()
  if (!(await s.locator('[data-field=timezone]').isVisible())) await s.locator('summary').click()
  assert.equal(await s.locator('[data-field=timezone]').inputValue(), 'Europe/London')
  await s.locator('[data-field=lat]').fill('95')
  await ui.button('คำนวณดวง').click()
  await s.getByText('ละติจูดต้องเป็น -90 ถึง 90').waitFor()
  assert.equal(await ui.calls('Read'), 0)
  await s.locator('[data-field=lat]').fill('51.5074')
  await place.fill('ลอนดอน') // only a label now
  await ui.button('คำนวณดวง').click()
  await s.getByRole('heading', { level: 1, name: 'ไม่ระบุชื่อ' }).waitFor()
  await s.locator('[data-save]').click()
  await s.getByText(/ใส่ชื่อในข้อมูลเกิด/).waitFor()
  assert.equal(await ui.calls('SavePerson'), 0, 'no nameless charts')
})

step('natal: selection, divisions, periods', '', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  const s = ui.s()
  await s.locator('[data-badge=nMars]').click()
  assert.equal(await s.locator('tr[data-row].on').getAttribute('data-row'), 'Mars')
  await s.locator('tr[data-row=Venus]').click()
  assert.equal(await s.locator('[data-badge][aria-pressed=true]').getAttribute('data-badge'), 'nVenus')
  await s.locator('[data-badge=nVenus]').press('Enter')
  assert.equal(await s.locator('tr[data-row].on').count(), 0)
  await s.locator('tr[data-row=Moon] button').press('Space')
  assert.equal(await s.locator('[data-badge][aria-pressed=true]').getAttribute('data-badge'), 'nMoon')

  const before = await text(s.locator('.two'))
  await ui.radio('นวางค์จักร')
  assert.notEqual(await text(s.locator('.two')), before)

  const period = s.locator('.dasha button').nth(1)
  await period.click()
  assert.equal(await period.getAttribute('aria-expanded'), 'true')
  assert.equal(await s.locator('.dasha .sub:not([hidden]) dt').count(), 9)
  // The three wheels show three different divisions.
  const wheels = await s.locator('.wheels svg').evaluateAll((all) => all.map((x) => x.getAttribute('aria-label').split(': ')[1]))
  assert.equal(new Set(wheels).size, 3)
})

step('natal: editing keeps input between screens and saves once', '', async (ui) => {
  await ui.open('ตัวอย่าง ข')
  await ui.button('แก้ไขข้อมูลเกิด').click()
  await ui.s().locator('[data-field=hour]').fill('7')
  await ui.nav('ทักษา')
  await ui.nav('ดวงกำเนิด')
  assert.equal(await ui.s().locator('[data-field=hour]').inputValue(), '7')
  await ui.button('คำนวณดวง').click()
  await ui.s().getByText('เวลา 07:45 น.').waitFor()
  await ui.button('บันทึกการแก้ไข').dblclick()
  await ui.s().locator('[data-save]:text("บันทึกแล้ว")').waitFor()
  assert.equal(await ui.calls('SavePerson'), 1)
  await ui.nav('คลังดวง')
  await ui.s().getByText('บันทึกไว้ 7 ดวง').waitFor()
  await ui.s().getByText('เวลา 07:45 น.').waitFor()
})

step('compare: saved and typed people, swap', '', async (ui) => {
  await ui.nav('ดวงสมพงษ์')
  const pick = ui.s().locator('.pickers > section')
  await pick.nth(0).getByRole('button', { name: /ตัวอย่าง ก/ }).click()
  await pick.nth(1).getByRole('radio', { name: 'กรอกเอง' }).check({ force: true })
  for (const [field, value] of [['name', 'คู่ทดสอบ'], ['day', '8'], ['year', '2538'], ['hour', '19'], ['minute', '45'], ['place', 'พระนคร']]) await pick.nth(1).locator(`[data-field=${field}]`).fill(value)
  await pick.nth(1).locator('[data-field=month]').selectOption('11')
  await pick.nth(1).locator('[role=option]').first().click()
  await pick.nth(1).getByRole('button', { name: 'ใช้ข้อมูลนี้' }).click()
  await ui.s().getByRole('heading', { name: 'คะแนนสมพงษ์' }).waitFor()
  assert.equal(await ui.s().locator('.parts tbody tr').count(), 8)
  const sum = (await ui.s().locator('.points').allInnerTexts()).slice(0).reduce((n, t) => n + parseFloat(t), 0)
  assert.equal(String(sum), await text(ui.s().locator('.total b')))
  await ui.button('สลับฝ่าย').click()
  await ui.s().locator('.wheels figcaption').first().getByText('คู่ทดสอบ').waitFor()
  await pick.nth(1).getByRole('button', { name: 'เปลี่ยน' }).click()
  assert.equal(await ui.s().getByRole('heading', { name: 'คะแนนสมพงษ์' }).count(), 0)
})

step('transit: shows exactly the date asked for', '', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await ui.nav('ดาวจร')
  const s = ui.s()
  const shown = s.locator('[data-shown]')
  await s.getByText('พฤหัสบดี 24 ธันวาคม 2569 เวลา 13:17 น.').waitFor()
  const part = (p) => s.locator(`[data-part=${p}]`).first()
  await part('hour').fill('0')
  await part('minute').fill('0')
  await part('day').fill('31')
  await s.getByText('พฤหัสบดี 31 ธันวาคม 2569 เวลา 00:00 น.').waitFor()
  await s.locator('[data-step=next]').click()
  await s.getByText('ศุกร์ 1 มกราคม 2570 เวลา 00:00 น.').waitFor()
  assert.equal(await part('year').inputValue(), '2570')
  await s.locator('[data-step=back]').click()
  await ui.radio('เดือน')
  await s.locator('[data-step=next]').click()
  await s.locator('[data-step=next]').click()
  await s.getByText('28 กุมภาพันธ์ 2570').waitFor()
  await ui.radio('ปี')
  await s.locator('[data-step=back]').click()
  await s.getByText('28 กุมภาพันธ์ 2569').waitFor()
  const calls = await ui.calls('TransitAt')
  await part('day').fill('30')
  await part('year').focus()
  await s.locator('summary, h1').first().click()
  await s.getByText('กุมภาพันธ์ 2569 มี 28 วัน').waitFor()
  assert.equal(await ui.calls('TransitAt'), calls, 'an impossible date is not sent')
  await ui.button('ตอนนี้').click()
  await s.getByText('24 ธันวาคม 2569 เวลา 13:17 น.').waitFor()
  assert.equal(await part('day').inputValue(), '24')
  await s.locator('tr[data-row=Mars] button').click()
  assert.equal(await s.locator('[data-badge=tMars]').getAttribute('aria-pressed'), 'true')
  assert.ok(await shown.isVisible())
})

step('transit: birth zones other than Bangkok', '', async (ui) => {
  await ui.open('เอมิลี ทดลอง')
  await ui.nav('ดาวจร')
  await ui.s().getByText('พฤหัสบดี 24 ธันวาคม 2569 เวลา 06:17 น.').waitFor()
  await ui.s().getByText('Europe/London (UTC+00:00)').waitFor()
  await ui.open('ปีใหม่ สมมติ') // the same moment, read in another zone
  await ui.nav('ดาวจร')
  await ui.s().getByText('พฤหัสบดี 24 ธันวาคม 2569 เวลา 01:17 น.').waitFor()
})

step('transit: the last request wins', '?jitter', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await ui.nav('ดาวจร')
  await ui.s().locator('[data-shown]').waitFor()
  for (let i = 0; i < 5; i++) await ui.s().locator('[data-step=next]').click()
  await ui.page.waitForTimeout(900)
  assert.match(await text(ui.s().locator('[data-shown]')), /29 ธันวาคม 2569/)
})

step('scanner: cancel, run, open one, export ICS', '?slow=40', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await ui.nav('ดาวจร')
  await ui.radio('ค้นหาเหตุการณ์')
  await ui.button('เริ่มค้นหา').click()
  await ui.s().getByRole('progressbar').waitFor()
  await ui.button('ยกเลิก').click()
  await ui.s().getByText('ยกเลิกแล้ว').waitFor()
  assert.equal(await ui.s().getByRole('alert').count(), 0, 'cancelling is not an error')
  await ui.button('3 เดือน').click()
  await ui.button('เริ่มค้นหา').click()
  await ui.s().getByRole('heading', { name: /^พบ \d+ เหตุการณ์/ }).waitFor()
  assert.ok((await ui.s().locator('section h3').count()) >= 3)
  await ui.button('ส่งออก').click()
  const dialog = ui.page.getByRole('dialog')
  await dialog.getByRole('radio', { name: 'ปฏิทิน (ICS)' }).check({ force: true })
  await dialog.locator('[data-run]').click()
  await dialog.getByText('ส่งออกเรียบร้อย').waitFor()
  const [sent] = await ui.page.evaluate(() => window.exports)
  assert.equal(sent.format, 'ics')
  assert.ok(sent.scan.events.length > 0)
  await dialog.getByRole('button', { name: 'ปิด', exact: true }).click()
  await ui.s().getByRole('button', { name: /^ดูดาวจร/ }).first().click()
  await ui.s().getByText('ศุกร์ 1 มกราคม 2570 เวลา 01:06 น.').waitFor()
  await ui.radio('ค้นหาเหตุการณ์')
  assert.equal(await ui.s().getByRole('heading', { name: /^พบ/ }).count(), 1, 'the results are still there')
  await ui.s().locator('[data-part=year]').nth(2).fill('2560')
  await ui.s().getByText('วันสิ้นสุดต้องอยู่หลังวันเริ่ม').waitFor()
  assert.ok(await ui.button('เริ่มค้นหา').isDisabled())
})

step('taksa: ages, centre years, name check', '', async (ui) => {
  await ui.nav('ทักษา')
  await ui.s().getByText('ยังไม่ได้เลือกดวง').waitFor()
  await ui.open('ตัวอย่าง ก')
  await ui.nav('ทักษา')
  const s = ui.s()
  const age = s.locator('[data-field=age]')
  assert.equal(await age.inputValue(), '35', 'born July 1992, so the 35th year is running')
  await s.getByText('25 ก.ค. 2569 ถึง 24 ก.ค. 2570').waitFor()
  await age.fill('0')
  await s.getByText('อายุย่างต้องเป็น 1 ถึง 120').waitFor()
  let centres = 0
  for (let a = 1; a <= 9; a++) {
    await age.fill(String(a))
    centres += await s.getByText(/ตกกลางตาราง/).count()
    assert.equal(await s.locator('.year [data-place=กาลกิณี]').count(), 1)
  }
  assert.equal(centres, 1, 'one centre year in nine')
  await ui.button('อายุปัจจุบัน').click()
  assert.equal(await age.inputValue(), '35')
  await s.locator('[data-field=check-name]').fill('ณัฐ X')
  await s.getByText('มีอักษรกาลกิณี ณ ฐ').waitFor()
  await s.getByText(/ไม่ใช่อักษรไทย.*X/).waitFor()
  await s.locator('[data-field=check-name]').fill('')
  await s.getByText(/พิมพ์ชื่อเพื่อดู/).waitFor()
  await s.locator('.life button').first().click()
  assert.equal(await s.locator('.life .sub:not([hidden]) dt').count(), 8)
})

step('library: search, delete, import', '', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await ui.nav('คลังดวง')
  const s = ui.s()
  await s.locator('[data-field=search]').fill('สงขลา')
  await s.getByText('พบ 1 ดวง').waitFor()
  await s.locator('[data-field=search]').fill('ไม่มีแน่')
  await s.getByText('ไม่พบดวงที่ตรงกับคำค้น').waitFor()
  await s.locator('[data-field=search]').fill('')
  await s.getByRole('button', { name: 'ลบ ตัวอย่าง ก' }).click()
  await ui.page.getByRole('dialog').getByRole('button', { name: 'ยกเลิก' }).click()
  await s.getByRole('button', { name: 'ลบ ตัวอย่าง ก' }).click()
  await ui.page.keyboard.press('Escape')
  await ui.page.getByRole('dialog').waitFor({ state: 'detached' })
  assert.equal(await ui.calls('DeletePerson'), 0)
  await s.getByRole('button', { name: 'ลบ ตัวอย่าง ก' }).click()
  await ui.page.getByRole('dialog').getByRole('button', { name: 'ลบดวง' }).click()
  await s.getByText('บันทึกไว้ 6 ดวง').waitFor()
  await ui.nav('ดวงกำเนิด') // still on screen, but no longer saved
  await ui.button('บันทึก').waitFor()

  await ui.nav('คลังดวง')
  assert.equal(await ui.calls('OldDatabases'), 0, 'nobody looked for old files yet')
  await ui.button('ค้นหาข้อมูลเดิมในเครื่องนี้').click()
  assert.equal(await ui.calls('ImportOld'), 0)
  await ui.button('นำเข้า').click()
  await s.getByText('ข้ามเพราะข้อมูลใช้ไม่ได้').waitFor()
  assert.deepEqual(await s.locator('.counts dd').allInnerTexts(), ['12', '3', '2', '1'])
})

step('export: options, double click, open', '', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await ui.button('ส่งออก').click()
  const dialog = ui.page.getByRole('dialog')
  await dialog.getByRole('checkbox', { name: 'โยค' }).uncheck()
  await dialog.getByRole('checkbox', { name: 'องศา' }).uncheck()
  await dialog.locator('[data-run]').dblclick()
  assert.ok(await dialog.locator('[data-run]').isDisabled())
  await ui.page.keyboard.press('Escape')
  await dialog.getByText('ส่งออกเรียบร้อย').waitFor()
  const sent = await ui.page.evaluate(() => window.exports)
  assert.equal(sent.length, 1, 'one file for a double click')
  assert.equal(sent[0].report, 'natal')
  assert.ok(!sent[0].options.sections.includes('yogas') && sent[0].options.sections.includes('taksa'))
  assert.ok(!sent[0].options.columns.includes('degrees'))
  await dialog.getByRole('button', { name: 'เปิดไฟล์' }).click()
  await dialog.getByRole('button', { name: 'แสดงในโฟลเดอร์' }).click()
  await ui.page.waitForTimeout(150)
  assert.equal(await ui.calls('OpenFile') + await ui.calls('ShowInFolder'), 2)
  await dialog.getByRole('button', { name: 'ปิด', exact: true }).click()
  await ui.button('ส่งออก').click()
  assert.ok(!(await dialog.getByRole('checkbox', { name: 'โยค' }).isChecked()), 'choices are remembered')
  for (const box of await dialog.locator('fieldset').filter({ hasText: 'ส่วนที่ต้องการ' }).getByRole('checkbox').all()) await box.uncheck()
  assert.ok(await dialog.locator('[data-run]').isDisabled(), 'an empty report cannot be sent')
})

step('export: cancelled in the save window', '?export=cancel', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await ui.button('ส่งออก').click()
  await ui.page.locator('[data-run]').click()
  await ui.page.getByText(/ยังไม่ได้ส่งออก/).waitFor()
  assert.equal(await ui.page.getByRole('dialog').getByRole('alert').count(), 0)
})

step('export: stopped while it works', '?export=long', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await ui.button('ส่งออก').click()
  const dialog = ui.page.getByRole('dialog')
  await dialog.locator('[data-run]').click()
  await dialog.getByText(/^กำลังส่งออก… เลือก/).waitFor()
  await dialog.getByRole('button', { name: 'ยกเลิก' }).click()
  await dialog.getByText('ยกเลิกการส่งออกแล้ว').waitFor()
  assert.equal(await dialog.getByRole('alert').count(), 0, 'cancelling is not an error')
  assert.ok(await dialog.locator('[data-run]').isEnabled())
  await dialog.getByRole('radio', { name: 'JSON' }).check({ force: true })
})

step('errors: shown as they are, with a retry', '?fail=Read,TransitAt,Export,Compare,CheckName', async (ui) => {
  await ui.nav('คลังดวง')
  await ui.s().locator('button.open').first().click()
  await ui.s().getByRole('alert').getByText('ทำงานไม่สำเร็จ').waitFor()
  assert.equal(await ui.s().locator('[data-field=name]').inputValue(), 'ตัวอย่าง ก', 'the form keeps what was sent')
  await ui.nav('ดวงสมพงษ์')
  for (const i of [0, 1]) await ui.s().locator('.pickers > section').nth(i).locator('li button').nth(i).click()
  await ui.s().getByRole('alert').waitFor()
  await ui.button('ลองอีกครั้ง').click()
  await ui.s().getByRole('alert').waitFor()
  assert.equal(await ui.calls('Compare'), 2)
})

step('errors: a failed export can be tried again', '?fail=Export', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await ui.button('ส่งออก').click()
  await ui.page.locator('[data-run]').click()
  await ui.page.getByRole('dialog').getByRole('alert').waitFor()
  await ui.page.getByRole('dialog').getByRole('button', { name: 'ลองอีกครั้ง' }).click()
  await ui.page.getByRole('dialog').getByRole('alert').waitFor()
  assert.equal(await ui.calls('Export'), 2)
})

step('errors: start failure', '?fail=Names', async (ui) => {
  await ui.page.getByRole('alert').getByText('ทำงานไม่สำเร็จ').waitFor()
  await ui.page.getByRole('button', { name: 'ลองอีกครั้ง' }).click()
  await ui.page.getByRole('alert').waitFor()
})

step('theme: follows the system until switched, and is remembered', '', async (ui) => {
  const theme = () => ui.page.evaluate(() => document.documentElement.dataset.theme)
  assert.equal(await theme(), 'dark')
  await ui.page.emulateMedia({ colorScheme: 'light' })
  await ui.page.waitForTimeout(50)
  assert.equal(await theme(), 'light')
  await ui.page.getByRole('button', { name: 'โหมดมืด' }).click()
  assert.equal(await theme(), 'dark')
  await ui.page.reload()
  assert.equal(await theme(), 'dark')
  await ui.page.getByRole('button', { name: 'โหมดสว่าง' }).click() // back to the system's own
  await ui.page.emulateMedia({ colorScheme: 'dark' })
  await ui.page.waitForTimeout(50)
  assert.equal(await theme(), 'dark')
}, { colorScheme: 'dark' })

/** Presses Esc again and again; the dialog stays, and so does the focus in it. */
async function pressEscape(ui, dialog, times) {
  for (let i = 0; i < times; i++) {
    await ui.page.keyboard.press('Escape')
    await ui.page.waitForTimeout(60)
    assert.equal(await dialog.count(), 1, `the dialog is open after Esc number ${i + 1}`)
    assert.ok(await ui.page.evaluate(() => !!document.activeElement.closest('dialog')), 'the focus is in the dialog')
  }
}

step('export: Esc cannot close a running export', '?export=long', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await ui.button('ส่งออก').click()
  const dialog = ui.page.getByRole('dialog')
  await dialog.locator('[data-run]').click()
  await dialog.getByText(/^กำลังส่งออก… เลือก/).waitFor()
  await pressEscape(ui, dialog, 5)
  await ui.page.mouse.click(5, 5)
  // Even when the browser closes it anyway, it comes back with everything in it.
  await ui.page.evaluate(() => document.querySelector('dialog').close())
  await ui.page.waitForTimeout(100)
  assert.ok(await dialog.getByRole('button', { name: 'ยกเลิก' }).isEnabled())
  await pressEscape(ui, dialog, 2)
  await dialog.getByText('ส่งออกเรียบร้อย').waitFor()
  assert.equal((await ui.page.evaluate(() => window.exports)).length, 1)
  await ui.page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'detached' })
  assert.equal(await ui.page.evaluate(() => document.activeElement.innerText), 'ส่งออก', 'the focus is back on the button')
  await ui.button('ส่งออก').click()
  assert.equal(await dialog.getByText('ส่งออกเรียบร้อย').count(), 0, 'the old result is not shown again')
})

step('export: Esc after stopping, and without closedby', '?export=long', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await ui.button('ส่งออก').click()
  const dialog = ui.page.getByRole('dialog')
  await dialog.locator('[data-run]').click()
  await dialog.getByText(/^กำลังส่งออก… เลือก/).waitFor()
  await ui.page.evaluate(() => document.querySelector('dialog').removeAttribute('closedby')) // an older WebView2
  await pressEscape(ui, dialog, 4)
  await dialog.getByRole('button', { name: 'ยกเลิก' }).click()
  await pressEscape(ui, dialog, 1)
  await dialog.getByText('ยกเลิกการส่งออกแล้ว').waitFor()
})

step('zoom: buttons, keys, wheel, and is remembered', '', async (ui) => {
  const group = ui.page.getByRole('group', { name: 'ขนาดหน้าจอ' }), now = () => ui.page.evaluate(() => [document.documentElement.style.zoom, localStorage.getItem('zoom')].join(' '))
  const press = (code, key) => ui.page.evaluate(([code, key]) => document.body.dispatchEvent(new KeyboardEvent('keydown', { code, key, ctrlKey: true, bubbles: true, cancelable: true })), [code, key])
  await group.getByRole('button', { name: 'ขยาย' }).click()
  await group.getByText('110%').waitFor()
  assert.equal(await now(), '1.1 110')
  await press('Equal', 'ช') // a Thai layout
  await group.getByText('125%').waitFor()
  await ui.page.keyboard.press('Control+Minus')
  await group.getByText('110%').waitFor()
  await press('Digit0', 'จ')
  await group.getByText('100%').waitFor()
  await ui.page.mouse.move(600, 400)
  await ui.page.keyboard.down('Control')
  for (let i = 0; i < 12; i++) await ui.page.mouse.wheel(0, 100)
  await ui.page.keyboard.up('Control')
  await group.getByText('70%').waitFor()
  assert.ok(await group.getByRole('button', { name: 'ย่อ' }).isDisabled())
  await ui.page.mouse.wheel(0, 100) // without Ctrl it scrolls
  await group.getByText('70%').waitFor()
  await ui.page.reload()
  await group.getByText('70%').waitFor()
  assert.equal(await now(), '0.7 70')
  await group.getByText('70%').click()
  assert.equal(await now(), '1 100')
})

const sign = (ui) => ui.page.locator('header .version')
const updating = async (ui) => {
  await sign(ui).click()
  const dialog = ui.page.getByRole('dialog', { name: 'อัปเดตโปรแกรม' })
  await dialog.waitFor()
  return dialog
}

step('update: the newest version is in use', '', async (ui) => {
  await sign(ui).getByText('รุ่น 2.0.0').waitFor()
  const dialog = await updating(ui)
  await dialog.getByText('ใช้รุ่นล่าสุดแล้ว').waitFor()
  assert.equal(await dialog.locator('[data-update]').count(), 0)
  await ui.page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'detached' })
  assert.ok(await ui.page.evaluate(() => document.activeElement.matches('.version')), 'the focus is back')
  await ui.page.waitForTimeout(3500) // the quiet check
  assert.equal(await ui.calls('KnownUpdate'), 1)
  assert.match(await text(sign(ui)), /^รุ่น 2\.0\.0/)
})

step('update: found, put off, cancelled, installed', '?update=new&slow=40', async (ui) => {
  const before = await ui.page.getByRole('navigation').boundingBox()
  await sign(ui).getByText('มีรุ่นใหม่ 2.1.0').waitFor()
  assert.equal((await ui.page.getByRole('navigation').boundingBox()).x, before.x, 'the menu does not move')
  assert.equal(await ui.page.getByRole('dialog').count(), 0, 'nothing opens by itself')
  let dialog = await updating(ui)
  await dialog.getByText('17.5 MB').waitFor()
  assert.match(await text(dialog.locator('.notes')), /<b>ข้อความธรรมดา<\/b>/, 'notes are plain text')
  assert.equal(await dialog.locator('.notes b').count(), 0)
  assert.equal(await dialog.locator('.warn').count(), 0, 'nothing is unsaved')
  await dialog.getByRole('button', { name: 'ภายหลัง' }).click()
  await dialog.waitFor({ state: 'detached' })
  assert.equal(await ui.calls('DownloadUpdate') + await ui.calls('InstallUpdate'), 0)

  await ui.s().locator('[data-field=day]').fill('5')
  dialog = await updating(ui)
  await dialog.getByText(/ยังไม่ได้บันทึก/).waitFor()
  await dialog.locator('[data-update]').click()
  await dialog.getByText('กำลังดาวน์โหลด…').waitFor()
  await pressEscape(ui, dialog, 3)
  await dialog.getByRole('button', { name: 'ยกเลิก' }).click()
  await dialog.getByText(/ยกเลิกแล้ว/).waitFor()
  assert.equal(await dialog.getByRole('alert').count(), 0, 'cancelling is not an error')
  assert.equal(await ui.calls('InstallUpdate'), 0)

  await dialog.locator('[data-update]').dblclick()
  await ui.page.waitForFunction(() => document.querySelector('[role=progressbar]')?.ariaValueNow > 40)
  await dialog.getByText('กำลังติดตั้ง โปรแกรมจะปิดแล้วเปิดใหม่เอง').waitFor()
  assert.equal(await dialog.getByRole('button', { name: 'ยกเลิก' }).count(), 0)
  await ui.page.waitForTimeout(200)
  await pressEscape(ui, dialog, 3)
  assert.ok(await dialog.locator('[data-update]').isDisabled())
  assert.deepEqual([await ui.calls('DownloadUpdate'), await ui.calls('InstallUpdate')], [1, 1])
})

step('update: only the page can help', '?update=manual', async (ui) => {
  const dialog = await updating(ui)
  await dialog.getByText(/ไม่ให้เขียนไฟล์/).waitFor()
  assert.equal(await dialog.locator('[data-update]').count(), 0)
  await dialog.getByRole('button', { name: 'เปิดหน้าดาวน์โหลด' }).click()
  await ui.page.waitForTimeout(150)
  assert.equal(await ui.calls('OpenDownloadPage'), 1)
})

step('update: errors, and trying again', '?update=new&slow=10&fail=CheckUpdate,InstallUpdate,KnownUpdate', async (ui) => {
  const dialog = await updating(ui)
  await dialog.getByRole('alert').waitFor()
  await ui.page.evaluate(() => window.mockFailing.shift())
  await dialog.getByRole('button', { name: 'ลองอีกครั้ง' }).click()
  await dialog.locator('[data-update]').click()
  await dialog.getByRole('alert').waitFor()
  assert.equal(await text(dialog.locator('[data-update]')), 'ลองอีกครั้ง')
  await ui.page.evaluate(() => window.mockFailing.shift())
  await dialog.locator('[data-update]').click()
  await dialog.getByText(/^กำลังติดตั้ง/).waitFor()
  assert.equal(await ui.calls('CheckUpdate'), 3, 'looked up again first')
})

for (const colorScheme of ['light', 'dark']) {
  step(`update: readable in a small window, ${colorScheme}`, '?update=new&slow=400', async (ui) => {
    await ui.page.setViewportSize({ width: 960, height: 640 })
    await ui.s().locator('[data-field=day]').fill('5')
    await sign(ui).getByText('มีรุ่นใหม่').waitFor()
    const dialog = await updating(ui)
    await dialog.locator('[data-update]').waitFor()
    const [warning, buttons] = [await dialog.locator('.warn').boundingBox(), await dialog.locator('.end').boundingBox()]
    assert.ok(warning.y + warning.height <= buttons.y, 'the warning is in view')
    assert.deepEqual(await unreadable(ui.page), [])
    await dialog.locator('[data-update]').click()
    await dialog.getByRole('progressbar').waitFor()
    assert.deepEqual(await unreadable(ui.page), [])
  }, { colorScheme })
}

step('scanner: no search while a date is wrong', '', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await ui.nav('ดาวจร')
  await ui.radio('ค้นหาเหตุการณ์')
  const part = (name, i) => ui.s().locator(`.period [data-part=${name}]`).nth(i)
  const start = ui.button('เริ่มค้นหา')
  await part('day', 0).fill('31')
  await part('month', 0).selectOption('2')
  await ui.s().locator('.go').getByText(/วันเริ่มยังไม่ถูกต้อง กุมภาพันธ์ 2569 มี 28 วัน/).waitFor()
  assert.ok(await start.isDisabled())
  assert.ok(await ui.button('1 ปี').isDisabled(), 'a span needs its first day')
  await part('day', 0).fill('28')
  assert.ok(await start.isEnabled())
  await part('year', 1).fill('')
  await ui.s().locator('.go').getByText(/วันสิ้นสุดยังไม่ถูกต้อง ใส่ปี พ.ศ./).waitFor()
  assert.ok(await start.isDisabled())
  // The same end as before the mistake, and it is shown again.
  await part('day', 0).fill('24')
  await part('month', 0).selectOption('12')
  await ui.button('1 ปี').click()
  assert.equal(await part('year', 1).inputValue(), '2570')
  await start.click()
  await ui.s().getByText('24 ธ.ค. 2569 ถึง 24 ธ.ค. 2570').waitFor()
})

step('transit: nothing uses the old date while a wrong one is typed', '', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await ui.nav('ดาวจร')
  const s = ui.s()
  await s.getByText('24 ธันวาคม 2569 เวลา 13:17 น.').waitFor()
  await s.locator('[data-part=day]').first().fill('32')
  for (const at of ['back', 'next']) assert.ok(await s.locator(`[data-step=${at}]`).isDisabled())
  assert.ok(await ui.button('ส่งออก').isDisabled())
  await s.locator('h1').click()
  await s.getByText('วันที่ต้องเป็น 1 ถึง 31').waitFor()
  await ui.button('ตอนนี้').click() // the same minute as before
  assert.equal(await s.locator('[data-part=day]').first().inputValue(), '24')
  await s.locator('[data-shown]').waitFor()
  await ui.page.waitForTimeout(150)
  assert.ok(await ui.button('ส่งออก').isEnabled())
})

const pickTwo = async (ui) => {
  await ui.nav('ดวงสมพงษ์')
  const pick = ui.s().locator('.pickers > section')
  await pick.nth(0).getByRole('button', { name: /ตัวอย่าง ก/ }).click()
  await pick.nth(1).getByRole('button', { name: /ตัวอย่าง ข/ }).click()
  await ui.s().getByRole('heading', { name: 'คะแนนสมพงษ์' }).waitFor()
  return pick
}
const recalculate = async (ui, fields) => {
  if (!(await ui.s().locator('[data-field=hour]').isVisible())) await ui.button('แก้ไขข้อมูลเกิด').click()
  if ('timezone' in fields && !(await ui.s().locator('[data-field=timezone]').isVisible())) await ui.s().locator('summary').click()
  for (const [field, value] of Object.entries(fields)) await ui.s().locator(`[data-field=${field}]`).fill(value)
  const reads = await ui.calls('Read')
  await ui.button('คำนวณดวง').click()
  await ui.page.waitForFunction((n) => window.mockCalls.filter((c) => c === 'Read').length > n, reads)
  await ui.button('คำนวณดวง').waitFor()
}
const savedNow = (ui) => ui.s().locator('[data-save]:text("บันทึกแล้ว")').waitFor()

step('compare: follows edited and deleted people', '', async (ui) => {
  const pick = await pickTwo(ui)
  await ui.open('ตัวอย่าง ก')
  await recalculate(ui, { hour: '23', year: '2540', name: 'ตัวอย่าง ก แก้' })
  await ui.button('บันทึกการแก้ไข').click()
  await savedNow(ui)
  await ui.nav('ดวงสมพงษ์')
  await pick.nth(0).locator('.chosen').getByText('25 กรกฎาคม 2540 เวลา 23:20 น.').waitFor()
  await ui.s().locator('.wheels figcaption').first().getByText('ตัวอย่าง ก แก้').waitFor()
  await ui.s().locator('.wheels').getByText('25 กรกฎาคม 2540 เวลา 23:20 น.').waitFor()
  assert.equal(await ui.calls('Compare'), 2)
  await ui.button('ส่งออก').click()
  await ui.page.locator('[data-run]').click()
  await ui.page.getByText('ส่งออกเรียบร้อย').waitFor()
  assert.equal(await ui.page.evaluate(() => `${window.exports[0].a.year} ${window.exports[0].a.hour}`), '1997 23')
  await ui.page.getByRole('dialog').getByRole('button', { name: 'ปิด', exact: true }).click()

  await ui.nav('คลังดวง')
  await ui.s().getByRole('button', { name: 'ลบ ตัวอย่าง ข' }).click()
  await ui.page.getByRole('dialog').getByRole('button', { name: 'ลบดวง' }).click()
  await ui.s().getByText('บันทึกไว้ 6 ดวง').waitFor()
  await ui.nav('ดวงสมพงษ์')
  await pick.nth(1).getByText('ตัวอย่าง ข ถูกลบออกจากคลังแล้ว เลือกคนใหม่').waitFor()
  assert.equal(await ui.s().getByRole('heading', { name: 'คะแนนสมพงษ์' }).count(), 0)
  assert.ok(await ui.button('ส่งออก').isDisabled())
  await pick.nth(1).getByRole('button', { name: /ปีใหม่/ }).click()
  await ui.s().getByRole('heading', { name: 'คะแนนสมพงษ์' }).waitFor()
  assert.equal(await pick.nth(1).getByText('ถูกลบออกจากคลังแล้ว').count(), 0)
})

step('compare: a failure leaves no old pair', '', async (ui) => {
  await pickTwo(ui)
  await ui.page.evaluate(() => window.mockFailing.push('Compare'))
  await ui.button('สลับฝ่าย').click()
  await ui.s().getByRole('alert').waitFor()
  assert.equal(await ui.s().locator('.wheels').count(), 0)
  assert.ok(await ui.button('ส่งออก').isDisabled())
})

step('saving keeps results, typed names and ages; another person does not', '', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await ui.nav('ทักษา')
  await ui.s().locator('[data-field=check-name]').fill('ชื่อลูกที่คิดไว้')
  await ui.s().locator('[data-field=age]').fill('50')
  await ui.nav('ดาวจร')
  await ui.radio('ค้นหาเหตุการณ์')
  await ui.button('เริ่มค้นหา').click()
  const found = ui.s().getByRole('heading', { name: /^พบ \d+ เหตุการณ์/ })
  await found.waitFor()

  await ui.nav('ดวงกำเนิด')
  await recalculate(ui, { name: 'ตัวอย่าง ก แก้' })
  await ui.button('บันทึกเป็นดวงใหม่').click()
  await savedNow(ui)
  await ui.nav('ดาวจร')
  await ui.page.waitForTimeout(300)
  assert.equal(await found.count(), 1, 'the results are still there')
  await ui.button('ส่งออก').click()
  await ui.page.locator('[data-run]').click()
  await ui.page.getByText('ส่งออกเรียบร้อย').waitFor()
  assert.deepEqual(await ui.page.evaluate(() => [window.exports[0].a.name, window.exports[0].scan.natal.birth.name]), ['ตัวอย่าง ก แก้', 'ตัวอย่าง ก แก้'], 'under the new name')
  await ui.page.getByRole('dialog').getByRole('button', { name: 'ปิด', exact: true }).click()
  await ui.nav('ทักษา')
  await ui.page.waitForTimeout(300)
  assert.equal(await ui.s().locator('[data-field=check-name]').inputValue(), 'ชื่อลูกที่คิดไว้')
  assert.equal(await ui.s().locator('[data-field=age]').inputValue(), '50')

  // The own name follows a new one as long as nobody typed another.
  await ui.s().locator('[data-field=check-name]').fill('ตัวอย่าง ก แก้')
  await ui.nav('ดวงกำเนิด')
  await recalculate(ui, { name: 'ตัวอย่าง ใหม่' })
  await ui.nav('ทักษา')
  assert.equal(await ui.s().locator('[data-field=check-name]').inputValue(), 'ตัวอย่าง ใหม่')

  await ui.open('ตัวอย่าง ข')
  await ui.nav('ทักษา')
  assert.equal(await ui.s().locator('[data-field=check-name]').inputValue(), 'ตัวอย่าง ข')
  await ui.nav('ดาวจร')
  assert.equal(await found.count(), 0, 'the results of another person are gone')
})

step('twins: the same birth is still another person', '', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await recalculate(ui, { name: 'แฝดน้อง' })
  await ui.button('บันทึกเป็นดวงใหม่').click()
  await savedNow(ui)
  await ui.nav('ทักษา')
  await ui.s().locator('[data-field=check-name]').fill('ชื่อที่คิดไว้')
  await ui.open('ตัวอย่าง ก')
  await ui.nav('ทักษา')
  assert.equal(await ui.s().locator('[data-field=check-name]').inputValue(), 'ตัวอย่าง ก')
})

step('scanner: saving goes on, a new chart cancels', '?slow=250', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await recalculate(ui, { name: 'ตัวอย่าง ก แก้' })
  await ui.nav('ดาวจร')
  await ui.radio('ค้นหาเหตุการณ์')
  await ui.button('เริ่มค้นหา').click()
  await ui.s().getByRole('progressbar').waitFor()
  await ui.nav('ดวงกำเนิด')
  await ui.button('บันทึกการแก้ไข').click()
  await savedNow(ui)
  await ui.nav('ดาวจร')
  assert.equal(await ui.s().getByRole('progressbar').count(), 1, 'saving does not stop it')
  assert.equal(await ui.calls('CancelScan'), 0)

  await ui.nav('ดวงกำเนิด')
  await ui.button('ดวงใหม่').click()
  await ui.page.waitForFunction(() => window.mockCalls.includes('CancelScan'))
  await ui.open('ตัวอย่าง ข')
  await ui.nav('ดาวจร')
  await ui.radio('ค้นหาเหตุการณ์')
  await ui.button('เริ่มค้นหา').click()
  await ui.s().getByRole('progressbar').waitFor()
  await ui.page.waitForTimeout(400)
  assert.equal(await ui.s().getByRole('alert').count(), 0, 'the old scan is not in the way')
  // Another person at once: cancelled too, and the new one does not hear of it.
  await ui.open('เอมิลี ทดลอง')
  await ui.nav('ดาวจร')
  await ui.page.waitForTimeout(400)
  assert.equal(await ui.calls('CancelScan'), 2)
  assert.equal(await ui.s().getByText('ยกเลิกแล้ว').count(), 0)
  assert.ok(await ui.button('เริ่มค้นหา').isEnabled())
})

step('natal: a save error belongs to one chart', '?fail=SavePerson', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await recalculate(ui, { hour: '9' })
  await ui.button('บันทึกการแก้ไข').click()
  await ui.s().getByRole('alert').getByText('ทำงานไม่สำเร็จ').waitFor()
  await ui.open('ตัวอย่าง ข')
  assert.equal(await ui.s().getByRole('alert').count(), 0)
})

step('natal: a save that ends after the next person was opened', '?late=SavePerson:900', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await recalculate(ui, { hour: '9' })
  await ui.button('บันทึกการแก้ไข').click()
  await ui.open('ตัวอย่าง ข')
  await ui.page.locator('.notice.shown').getByText('บันทึก ตัวอย่าง ก แล้ว').waitFor()
  await savedNow(ui)
  await recalculate(ui, { hour: '10' })
  await ui.button('บันทึกการแก้ไข').click()
  await savedNow(ui)
  await ui.nav('คลังดวง')
  await ui.s().getByText('บันทึกไว้ 7 ดวง').waitFor()
  await ui.s().locator('li', { hasText: 'ตัวอย่าง ก' }).getByText('เวลา 09:20 น.').waitFor()
  await ui.s().locator('li', { hasText: 'ตัวอย่าง ข' }).getByText('เวลา 10:45 น.').waitFor()
})

step('natal: a save that fails after the next person was opened is still told', '?late=SavePerson:700&fail=SavePerson', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await recalculate(ui, { hour: '9' })
  await ui.button('บันทึกการแก้ไข').click()
  await ui.open('ตัวอย่าง ข')
  await ui.page.locator('.notice.shown').getByText(/^บันทึก ตัวอย่าง ก ไม่สำเร็จ/).waitFor()
  assert.equal(await ui.s().getByRole('alert').count(), 0)
})

step('time: the offsets of Go, not of the browser', '', async (ui) => {
  await ui.open('ปีใหม่ สมมติ')
  await ui.button('แก้ไขข้อมูลเกิด').click()
  await ui.s().locator('[data-field=month]').selectOption('3')
  await recalculate(ui, { day: '8', year: '2569', hour: '2', minute: '30' })
  await ui.s().getByRole('alert').getByText(/^เวลานี้ไม่มีอยู่จริง/).waitFor() // Go says so

  await ui.nav('ดาวจร')
  const part = (p) => ui.s().locator(`[data-part=${p}]`).first()
  await ui.s().locator('[data-shown]').waitFor()
  await part('day').fill('1')
  await part('month').selectOption('11')
  await part('hour').fill('1')
  await part('minute').fill('30')
  await ui.s().getByText('1 พฤศจิกายน 2569 เวลา 01:30 น.').waitFor()
  await ui.s().getByText('America/New_York (UTC−04:00)').waitFor() // the first of the two
  await part('day').fill('8')
  await part('month').selectOption('3')
  await part('hour').fill('2')
  await part('year').focus()
  await ui.s().locator('h1').click()
  await ui.s().getByText('ไม่มีเวลานี้ในวันนั้น เพราะเขตเวลานี้ปรับนาฬิกาไปข้างหน้า').waitFor()
  await part('hour').fill('3')
  await ui.s().getByText('8 มีนาคม 2569 เวลา 03:30 น.').waitFor()

  await ui.nav('ดวงกำเนิด')
  await ui.button('ดวงใหม่').click()
  for (const [f, v] of [['day', '1'], ['year', '2530'], ['hour', '6'], ['minute', '0']]) await ui.s().locator(`[data-field=${f}]`).fill(v)
  await ui.s().locator('[data-field=month]').selectOption('1')
  await ui.s().locator('summary').click()
  for (const [f, v] of [['lat', '49.9'], ['lon', '-97.1'], ['timezone', 'America/Winnipeg']]) await ui.s().locator(`[data-field=${f}]`).fill(v)
  await ui.button('คำนวณดวง').click()
  await ui.s().getByRole('heading', { level: 1, name: 'ไม่ระบุชื่อ' }).waitFor()
  await ui.nav('ดาวจร')
  await part('day').fill('15')
  await part('month').selectOption('1')
  await part('year').fill('2570')
  await part('hour').fill('12')
  await part('minute').fill('0')
  await ui.s().getByText('15 มกราคม 2570 เวลา 12:00 น.').waitFor()
  await ui.s().getByText('America/Winnipeg (UTC−06:00)').waitFor()
  assert.equal(await ui.calls('ZoneOffsets'), 2, 'one question for each timezone')
})

step('time: no chart is shown in a timezone that could not be read', '?fail=ZoneOffsets', async (ui) => {
  await ui.nav('คลังดวง')
  await ui.s().locator('button.open').first().click()
  await ui.s().getByRole('alert').getByText('ทำงานไม่สำเร็จ').waitFor()
  await ui.s().getByRole('heading', { name: 'เริ่มดวงใหม่' }).waitFor()
})

step('natal: another person who cannot be read does not leave the old chart', '', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await recalculate(ui, { timezone: 'EST' }) // the browser knows it, the mock does not
  await ui.s().getByRole('alert').getByText('ไม่รู้จักเขตเวลานี้').waitFor()
  await ui.s().getByRole('heading', { level: 1, name: 'ตัวอย่าง ก' }).waitFor() // the same person stays
  await ui.button('ปิดและคืนค่าเดิม').click()
  assert.equal(await ui.s().getByRole('alert').count(), 0, 'nothing is wrong with what is there now')
  await ui.page.evaluate(() => window.mockFailing.push('Read'))
  await ui.nav('คลังดวง')
  await ui.s().locator('button.open', { hasText: 'ตัวอย่าง ข' }).click()
  await ui.s().getByRole('alert').getByText('ทำงานไม่สำเร็จ').waitFor()
  await ui.s().getByRole('heading', { name: 'เริ่มดวงใหม่' }).waitFor()
  assert.equal(await ui.s().locator('[data-field=name]').inputValue(), 'ตัวอย่าง ข')
})

step('library: a damaged file, from the library', '?library=damaged', async (ui) => {
  await ui.nav('คลังดวง')
  const s = ui.s()
  await s.getByRole('heading', { name: 'ไฟล์คลังดวงเสียหาย' }).waitFor()
  await s.getByText('อ่านรายชื่อไม่ได้').waitFor()
  await s.getByText(/Aetox Astro\\charts\.db$/).waitFor()
  assert.equal(await s.getByRole('alert').count(), 1, 'said once')
  assert.deepEqual(await unreadable(ui.page), [])
  await ui.button('เก็บไฟล์เดิมและเริ่มคลังใหม่').click()
  const dialog = ui.page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'ยกเลิก' }).click()
  assert.equal(await ui.calls('ResetLibrary'), 0, 'nothing happens without a yes')
  await ui.button('เก็บไฟล์เดิมและเริ่มคลังใหม่').click()
  await dialog.getByRole('button', { name: 'เริ่มคลังใหม่' }).dblclick()
  await s.getByRole('heading', { name: 'เริ่มคลังดวงใหม่แล้ว' }).waitFor()
  await s.getByText(/charts-damaged-2026-12-24-131700\.db$/).waitFor()
  await s.getByText('บันทึกไว้ 0 ดวง').waitFor()
  assert.equal(await ui.calls('ResetLibrary'), 1)
  assert.deepEqual(await unreadable(ui.page), [])
  await ui.button('ปิดข้อความนี้').click()
  assert.equal(await s.getByRole('heading', { name: 'เริ่มคลังดวงใหม่แล้ว' }).count(), 0)
})

step('library: a file that breaks later, from the save button', '', async (ui) => {
  await ui.nav('คลังดวง')
  await ui.button('ค้นหาข้อมูลเดิมในเครื่องนี้').click()
  await ui.button('นำเข้า').click()
  await ui.s().locator('.counts').waitFor()
  const pick = await pickTwo(ui)
  await ui.open('ตัวอย่าง ก')
  await recalculate(ui, { hour: '9' })
  await ui.button('บันทึกการแก้ไข').click()
  await savedNow(ui)
  await recalculate(ui, { hour: '11' })
  await ui.page.evaluate(() => { window.mockLibrary.state = 'damaged' })
  await ui.button('บันทึกการแก้ไข').click()
  const s = ui.s()
  await s.getByRole('heading', { name: 'ไฟล์คลังดวงเสียหาย' }).waitFor()
  assert.equal(await s.getByRole('alert').count(), 1)
  assert.equal(await ui.page.locator('.notice.shown').count(), 0, 'nothing still says that it was saved')
  // Calculating and exporting go on.
  await recalculate(ui, { hour: '10' })
  await s.getByText('เวลา 10:20 น.').waitFor()
  await ui.button('ส่งออก').click()
  await ui.page.locator('[data-run]').click()
  await ui.page.getByText('ส่งออกเรียบร้อย').waitFor()
  await ui.page.keyboard.press('Escape')
  await ui.button('บันทึกการแก้ไข').click()
  await ui.button('เก็บไฟล์เดิมและเริ่มคลังใหม่').click()
  await ui.page.getByRole('dialog').getByRole('button', { name: 'เริ่มคลังใหม่' }).click()
  await s.getByText(/charts-damaged-/).waitFor()
  await ui.button('บันทึก').click() // a new person of the new library
  await savedNow(ui)
  await ui.nav('คลังดวง')
  await ui.s().getByText('บันทึกไว้ 1 ดวง').waitFor()
  assert.equal(await ui.s().locator('.counts').count(), 0, 'the import went into the old library')
  await ui.nav('ดวงสมพงษ์') // chosen people stay, but have no place in the new library
  await pick.nth(0).locator('.chosen').getByText('เวลา 09:20 น.').waitFor()
})

for (const [state, title] of Object.entries({
  locked: 'ไฟล์คลังดวงถูกโปรแกรมอื่นใช้อยู่', readonly: 'ไฟล์คลังดวงเขียนไม่ได้',
  newer: 'ไฟล์คลังดวงมาจากโปรแกรมรุ่นใหม่กว่า', other: 'เปิดไฟล์คลังดวงไม่ได้',
})) {
  step(`library: a file that is ${state}`, `?library=${state}`, async (ui) => {
    await ui.nav('คลังดวง')
    await ui.s().getByRole('heading', { name: title }).waitFor()
    assert.equal(await ui.s().getByRole('button', { name: /เริ่มคลังใหม่/ }).count(), 0, 'only a damaged file is put aside')
    await ui.page.evaluate(() => { window.mockLibrary.state = 'ok' })
    await ui.button('ลองอีกครั้ง').click()
    await ui.s().getByText('บันทึกไว้ 7 ดวง').waitFor()
    await ui.s().getByRole('heading', { name: title }).waitFor({ state: 'detached' })
    await ui.open('ตัวอย่าง ก')
    await recalculate(ui, { hour: '9' })
    await ui.page.evaluate((s) => { window.mockLibrary.state = s }, state)
    await ui.button('บันทึกการแก้ไข').click()
    await ui.s().getByRole('heading', { name: title }).waitFor()
    await ui.page.evaluate(() => { window.mockLibrary.state = 'ok' })
    await ui.button('ลองอีกครั้ง').click()
    await savedNow(ui)
    assert.equal(await ui.s().getByRole('alert').count(), 0)
    assert.equal(await ui.calls('ResetLibrary'), 0)
  })
}

step('place: every district with its province and source', '', async (ui) => {
  const place = ui.s().getByRole('combobox', { name: 'สถานที่เกิด' })
  await place.fill('เฉลิม')
  const options = ui.s().locator('[role=option]')
  await options.first().waitFor()
  assert.deepEqual(await options.allInnerTexts(), ['เฉลิมพระเกียรติ สระบุรี', 'เฉลิมพระเกียรติ นครราชสีมา'])
  await ui.s().getByText('ข้อมูลอำเภอจาก GeoNames').waitFor()
  assert.equal(await ui.s().getByText('© OpenStreetMap contributors').count(), 0)
  await options.nth(1).click()
  assert.equal(await place.inputValue(), 'เฉลิมพระเกียรติ นครราชสีมา')
  assert.match(await text(ui.s().locator('summary')), /15\.005, 102\.27 Asia\/Bangkok/)
})

step('place: Enter does not take a place of the text before', '?late=Places:500', async (ui) => {
  const place = ui.s().getByRole('combobox', { name: 'สถานที่เกิด' })
  await place.fill('เชียงใหม่')
  await ui.s().locator('[role=option]').first().waitFor()
  await place.fill('ขอนแก่น')
  await place.press('Enter')
  assert.equal(await place.inputValue(), 'ขอนแก่น')
  await ui.s().locator('[role=option]', { hasText: 'ขอนแก่น' }).waitFor()
  await place.press('Enter')
  assert.equal(await place.inputValue(), 'เมืองขอนแก่น')
})

for (const colorScheme of ['light', 'dark']) {
  step(`look: text size, contrast, focus, width (${colorScheme})`, '', async (ui) => {
    await ui.open('ปิ่นปินัทธ์')
    const visit = {
      'ดวงกำเนิด': async () => ui.button('แก้ไขข้อมูลเกิด').click(),
      'ดวงสมพงษ์': async () => { for (const i of [0, 1]) await ui.s().locator('.pickers > section').nth(i).locator('li button').nth(5).click() },
      'ดาวจร': async () => ui.s().locator('[data-shown]').waitFor(),
      'ทักษา': async () => ui.s().locator('.verdict').waitFor(),
      'คลังดวง': async () => {},
    }
    for (const [name, act] of Object.entries(visit)) {
      await ui.nav(name)
      await act()
      await ui.page.waitForTimeout(400)
      for (const width of [960, 1280, 2560]) {
        await ui.page.setViewportSize({ width, height: width === 960 ? 640 : 820 })
        const over = await ui.page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
        assert.ok(over <= 0, `${name} scrolls sideways at ${width}`)
      }
      const bad = await unreadable(ui.page)
      assert.deepEqual(bad, [], name)
      const unnamed = await ui.s().locator('input, select, button').evaluateAll((all) => all.filter((e) => e.checkVisibility() &&
        !(e.labels?.length || e.getAttribute('aria-label') || e.innerText?.trim())).map((e) => e.outerHTML))
      assert.deepEqual(unnamed, [], `${name}: every control has a label`)
    }
    // Every stop of the Tab key shows where it is.
    await ui.nav('ดวงกำเนิด')
    for (let i = 0; i < 40; i++) {
      await ui.page.keyboard.press('Tab')
      const seen = await ui.page.evaluate(() => {
        const e = document.activeElement
        if (e === document.body) return true
        const shows = (x) => x && getComputedStyle(x).outlineStyle !== 'none' && parseFloat(getComputedStyle(x).outlineWidth) >= 2
        return shows(e) || shows(e.nextElementSibling) || (e.matches('.badge') && getComputedStyle(e.querySelector('.ring')).opacity === '1') || e.outerHTML
      })
      assert.equal(seen, true)
    }
  }, { colorScheme })
}

// A few at a time; no step knows of another.
await Promise.all([1, 2, 3, 4].map(async () => { for (let next; (next = steps.shift());) await next() }))
await browser.close()
await server.close()
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
