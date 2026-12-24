// Clicks through every feature over the mock, in the installed Edge.
// npm run e2e            all steps
// npm run e2e -- export  only the steps with this word in their name
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const NOW = new Date('2026-12-24T06:17:00Z')
const only = process.argv[2] ?? ''
const server = await createServer({ server: { port: 5211, hmr: false, watch: null }, logLevel: 'error' })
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
      /** The screen in the middle, the panel on the right, the library on the left, and the open dialog. */
      s: () => page.locator('main .view.on'),
      panel: () => page.locator('.panel'),
      library: () => page.locator('aside'),
      dialog: () => page.getByRole('dialog'),
      nav: (text) => page.getByRole('navigation').getByRole('button', { name: text }).click(),
      button: (text, exact = true) => page.locator('main .view.on').getByRole('button', { name: text, exact }),
      calls: (what) => page.evaluate((w) => window.mockCalls.filter((c) => c === w).length, what),
      radio: (text) => page.getByRole('radio', { name: text, exact: true }).check({ force: true }),
      pick: (person) => page.locator('aside button.open', { hasText: person }).click(),
      async open(person) {
        await this.nav('ดวงกำเนิด')
        await this.pick(person)
        await this.s().getByRole('heading', { level: 1, name: person }).waitFor()
      },
      /** Types into the sheet with the data of a birth; the wheels take digits. */
      async fill({ name, ...wheels }) {
        const names = { year: 'ปี พ.ศ.', month: 'เดือน', day: 'วันที่', hour: 'ชั่วโมง', minute: 'นาที' }
        if (name !== undefined) await this.dialog().locator('[data-field=name]').fill(name)
        for (const part of Object.keys(names)) if (part in wheels) await this.wheel(this.dialog(), names[part], wheels[part])
      },
      async wheel(scope, name, digits) {
        const wheel = scope.getByRole('spinbutton', { name, exact: true })
        await wheel.focus()
        await page.keyboard.type(String(digits))
        await wheel.blur()
      },
      /** Changes the chart on screen in the sheet. */
      async change(values, press = 'บันทึกการแก้ไข') {
        await this.button('แก้ไข').click()
        await this.fill(values)
        await this.press(press)
        await this.dialog().waitFor({ state: 'detached' })
      },
      /** A button of the sheet, once the chart of what was typed has been read. */
      async press(name) {
        await page.waitForTimeout(150)
        await this.dialog().getByRole('button', { name, exact: true }).click()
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
    if (!n.data.trim() || !e.checkVisibility({ visibilityProperty: true }) || e.closest('svg, .sr, .planet.on, script, style, option, .notice, [popover]:not(:popover-open), .fold:not(.open)')) continue
    const style = getComputedStyle(e)
    if (parseFloat(style.fontSize) < 12) out.push(`${style.fontSize}: ${n.data}`)
    let back = e
    while (back && (rgb(getComputedStyle(back).backgroundColor)[3] ?? 1) === 0) back = back.parentElement
    const a = light(rgb(style.color)), b = light(back ? rgb(getComputedStyle(back).backgroundColor) : [255, 255, 255])
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
    if (ratio < 4.5) out.push(`contrast ${ratio.toFixed(2)}: ${n.data} ${style.color} on ${back && getComputedStyle(back).backgroundColor}`)
  }
  return out
})

/** Presses Esc again and again; the dialog stays, and so does the focus in it. */
async function pressEscape(ui, dialog, times) {
  for (let i = 0; i < times; i++) {
    await ui.page.keyboard.press('Escape')
    await ui.page.waitForTimeout(60)
    assert.equal(await dialog.count(), 1, `the dialog is open after Esc number ${i + 1}`)
    assert.ok(await ui.page.evaluate(() => !!document.activeElement.closest('dialog')), 'the focus is in the dialog')
  }
}

const menu = (ui) => ui.page.getByRole('button', { name: 'เมนูเพิ่มเติม' }).click()
/** Leaves the sheet of a new chart half-way. */
const halfway = async (ui) => {
  await ui.s().waitFor()
  await ui.page.keyboard.press('KeyN')
  await ui.dialog().waitFor()
  await ui.fill({ day: 5 })
  await ui.page.keyboard.press('Escape')
  await ui.dialog().waitFor({ state: 'detached' })
}
const shownDate = (ui) => text(ui.s().locator('[data-shown]'))
const saved = (ui) => ui.s().locator('[data-save]').waitFor({ state: 'detached' })

step('sky: is there at once, and needs nobody', '?empty', async (ui) => {
  await ui.s().getByText('พฤหัสบดี 24 ธันวาคม 2569').waitFor()
  await ui.s().getByText('13:17 น. Asia/Bangkok (UTC+07:00)').waitFor()
  await ui.panel().locator('[data-row=Sun]').getByText('ธนู 7°48′').waitFor()
  assert.equal(await ui.panel().locator('[data-row]').count(), 10)
  assert.equal(await ui.panel().getByText(/เรือน/).count(), 0, 'no houses without a lagna')
  await ui.panel().locator('[data-event]').first().getByText('อังคารเริ่มพักรในสิงห์').waitFor()
  assert.deepEqual([await ui.calls('TransitAt'), await ui.calls('Read')], [0, 0])
  assert.equal(await ui.s().getByRole('button', { name: 'ส่งออก' }).count(), 0)
  await ui.panel().locator('[data-row=Mars]').click()
  assert.equal(await ui.s().locator('[data-badge=tMars]').getAttribute('aria-pressed'), 'true')
  await ui.s().locator('[data-badge=tVenus]').press('Enter')
  assert.equal(await ui.panel().locator('[data-row].on').getAttribute('data-row'), 'Venus')
  await ui.page.keyboard.press('Escape')
  assert.equal(await ui.panel().locator('[data-row].on').count(), 0)
})

step('sky: steps, keys, a picked date, and back to now', '', async (ui) => {
  const s = ui.s()
  const at = (date) => s.locator('[data-shown]', { hasText: date }).waitFor()
  await ui.radio('วัน')
  await s.locator('[data-step=next]').click()
  await at('ศุกร์ 25 ธันวาคม 2569')
  await s.locator('[data-step=back]').click()
  await ui.page.locator('canvas[role=slider]').press('ArrowLeft')
  await at('23 ธันวาคม 2569')
  await s.locator('[data-shown]').click()
  const wheels = s.locator('[popover]:popover-open')
  await ui.wheel(wheels, 'วันที่', 31)
  await ui.wheel(wheels, 'ชั่วโมง', '00')
  await ui.wheel(wheels, 'นาที', '00')
  await at('พฤหัสบดี 31 ธันวาคม 2569')
  await s.getByText('00:00 น.').waitFor()
  await ui.page.keyboard.press('Escape')
  await ui.radio('เดือน')
  await s.locator('[data-step=next]').click()
  await s.locator('[data-step=next]').click()
  await at('28 กุมภาพันธ์ 2570') // the 31st is no day of February
  await ui.radio('ปี')
  await s.locator('[data-step=back]').click()
  await at('28 กุมภาพันธ์ 2569')
  await ui.button('ตอนนี้').click()
  await at('24 ธันวาคม 2569')
  await s.getByText('13:17 น.').waitFor()
  assert.ok(await ui.button('ตอนนี้').isDisabled())
})

step('sky: the hand, the wheel and playing move the time', '', async (ui) => {
  const before = await shownDate(ui)
  const box = await ui.page.locator('canvas[role=slider]').boundingBox()
  const [x, y] = [box.x + box.width / 2, box.y + 45]
  await ui.page.mouse.move(x, y)
  await ui.page.mouse.down()
  for (let i = 1; i <= 10; i++) await ui.page.mouse.move(x - i * 17, y)
  await ui.page.waitForTimeout(120) // holds still, so it does not fly on
  await ui.page.mouse.up()
  await ui.s().locator('[data-shown]', { hasText: '3 มกราคม 2570' }).waitFor()
  await ui.page.mouse.wheel(0, 300)
  await ui.page.waitForTimeout(1500)
  const after = await shownDate(ui)
  assert.notEqual(after, before)
  await ui.page.keyboard.press('Tab')
  await ui.s().locator('[data-play]').click()
  await ui.page.waitForTimeout(700)
  await ui.s().locator('[data-play]').click()
  const stopped = await shownDate(ui)
  assert.notEqual(stopped, after)
  await ui.page.waitForTimeout(300)
  assert.equal(await shownDate(ui), stopped)
  await ui.button('ตอนนี้').click()
  await ui.s().locator('[data-shown]', { hasText: '24 ธันวาคม 2569' }).waitFor()
  await ui.panel().locator('[data-event]').first().click()
  await ui.s().locator('[data-shown]', { hasText: 'ศุกร์ 1 มกราคม 2570' }).waitFor()
  await ui.s().getByText('01:06 น.').waitFor()
})

step('sky: compared with a person, and alone again', '', async (ui) => {
  await ui.pick('ตัวอย่าง ก')
  await ui.s().getByText('เทียบกับ ตัวอย่าง ก').waitFor()
  await ui.panel().locator('[data-row=Sun]').getByText(/เรือนปุตตะ/).waitFor()
  await ui.panel().getByText('มุมถึงดวงกำเนิด').waitFor()
  assert.equal(await ui.s().locator('[data-badge]:visible').count(), 21, 'both rings')
  await ui.button('ส่งออก').click()
  await ui.page.locator('[data-run]').click()
  await ui.page.getByText('ส่งออกเรียบร้อย').waitFor()
  assert.deepEqual(await ui.page.evaluate(() => [window.exports[0].report, window.exports[0].at]), ['transit', '2026-12-24T06:17:00.000Z'])
  await ui.dialog().getByRole('button', { name: 'ปิด', exact: true }).click()
  await ui.s().getByRole('button', { name: 'ดูดาวจรอย่างเดียว' }).click()
  await ui.panel().getByText(/เรือน/).first().waitFor({ state: 'detached' })
  assert.equal(await ui.library().locator('[aria-current]').count(), 0)
  await ui.button('เทียบกับ ตัวอย่าง ก').click() // still open
  await ui.panel().locator('[data-row=Sun]').getByText(/เรือนปุตตะ/).waitFor()
  await ui.pick('ตัวอย่าง ก') // the same person once more
  await ui.panel().getByText(/เรือน/).first().waitFor({ state: 'detached' })
  assert.equal(await ui.calls('Read'), 1)
})

step('sky: birth zones other than Bangkok', '', async (ui) => {
  await ui.pick('เอมิลี ทดลอง')
  await ui.s().getByText('06:17 น. Europe/London (UTC+00:00)').waitFor()
  await ui.pick('ปีใหม่ สมมติ') // the same moment, read in another zone
  await ui.s().getByText('01:17 น. America/New_York (UTC−05:00)').waitFor()
  await ui.s().getByRole('button', { name: 'ดูดาวจรอย่างเดียว' }).click()
  await ui.s().getByText('13:17 น. Asia/Bangkok').waitFor()
})

step('sky: the last request wins', '?jitter', async (ui) => {
  await ui.radio('วัน')
  for (let i = 0; i < 5; i++) await ui.s().locator('[data-step=next]').click()
  await ui.page.waitForTimeout(1500)
  assert.match(await shownDate(ui), /29 ธันวาคม 2569/)
  assert.ok(await ui.panel().locator('[data-row=Sun]').getByText('ธนู').isVisible())
})

step('sky: errors are told, with a retry', '?fail=SkyAt,SkyEvents', async (ui) => {
  await ui.panel().getByRole('alert').nth(1).waitFor()
  await ui.page.evaluate(() => window.mockFailing.splice(0))
  for (let i = 0; i < 2; i++) await ui.panel().getByRole('button', { name: 'ลองอีกครั้ง' }).first().click()
  await ui.panel().getByRole('alert').first().waitFor({ state: 'detached' })
  await ui.panel().locator('[data-event]').first().waitFor()
})

step('sheet: a new chart without typing a place', '?empty', async (ui) => {
  await ui.nav('ดวงกำเนิด')
  await ui.s().getByText(/ยังไม่ได้เลือกดวง/).waitFor()
  await ui.button('ดวงใหม่').click()
  const d = ui.dialog()
  await d.getByText(/^ลัคนา/).waitFor() // the chart of what is picked is there at once
  await d.getByRole('button', { name: 'เหนือ' }).click()
  assert.equal(await d.getByRole('listbox', { name: 'จังหวัด' }).getByRole('option').count(), 9)
  await d.getByRole('option', { name: 'เชียงใหม่', exact: true }).click()
  await d.getByText(/เมืองเชียงใหม่$/).last().waitFor()
  await d.getByRole('option', { name: 'สันทราย', exact: true }).click()
  await d.getByText(/สันทราย เชียงใหม่$/).waitFor()
  await ui.fill({ day: 31 })
  await ui.fill({ month: 2 })
  assert.equal(await d.getByRole('spinbutton', { name: 'วันที่' }).getAttribute('aria-valuetext'), '28', 'there is no 31 February')
  await ui.fill({ year: 1992 }) // CE
  assert.equal(await d.getByRole('spinbutton', { name: 'ปี พ.ศ.' }).getAttribute('aria-valuetext'), '2535')
  await ui.fill({ month: 7, day: 25, hour: 8, minute: 20 })
  await d.getByText(/เสาร์ 25 กรกฎาคม 2535 เวลา 08:20 น\./).waitFor()

  await ui.press('บันทึก')
  await d.getByText('ใส่ชื่อก่อนบันทึก').waitFor()
  assert.equal(await ui.page.evaluate(() => document.activeElement.dataset.field), 'name')
  assert.equal(await ui.calls('SavePerson'), 0, 'no nameless charts')
  await ui.press('ดูอย่างเดียว')
  await ui.s().getByRole('heading', { level: 1, name: 'ไม่ระบุชื่อ' }).waitFor()
  assert.equal(await ui.calls('SavePerson'), 0, 'looking saves nothing')
  await ui.s().locator('[data-save]').click() // asks for the name
  await ui.dialog().getByText('ใส่ชื่อก่อนบันทึก').waitFor()
  await ui.fill({ name: 'สมมติ ทดสอบ' })
  await ui.dialog().locator('[data-field=name]').press('Enter')
  await ui.page.locator('.notice.shown').waitFor()
  await saved(ui)
  await ui.library().getByText('บันทึกไว้ 1 ดวง').waitFor()
  assert.equal(await ui.calls('SavePerson'), 1)
  await ui.page.locator('.notice.shown').waitFor({ state: 'detached' })
})

step('sheet: the mouse turns the wheels, the map picks the place', '', async (ui) => {
  await ui.library().getByRole('button', { name: 'ดวงใหม่' }).click()
  const d = ui.dialog()
  const value = (name) => d.getByRole('spinbutton', { name, exact: true }).getAttribute('aria-valuetext')
  const month = await d.getByRole('spinbutton', { name: 'เดือน' }).boundingBox()
  await ui.page.mouse.move(month.x + month.width / 2, month.y + 79)
  await ui.page.mouse.wheel(0, 100)
  assert.equal(await value('เดือน'), 'กุมภาพันธ์', 'a notch is one month')
  await ui.page.waitForTimeout(500)
  await ui.page.mouse.click(month.x + month.width / 2, month.y + 79 + 60)
  assert.equal(await value('เดือน'), 'เมษายน', 'a click takes the number under it')
  await d.getByRole('spinbutton', { name: 'นาที' }).press('ArrowUp')
  assert.equal(await value('นาที'), '59', 'it goes round')
  const map = await d.locator('canvas').boundingBox()
  await ui.page.waitForTimeout(300)
  await ui.page.mouse.click(map.x + map.width * 0.75, map.y + map.height * 0.38) // the north-east
  await ui.page.waitForTimeout(200)
  const place = await d.getByRole('listbox', { name: 'จังหวัด' }).locator('[aria-selected=true]').innerText()
  assert.notEqual(place, 'กรุงเทพมหานคร')
  assert.match(await text(d.locator('.live')), new RegExp(place))
})

step('sheet: searching, the internet, and coordinates by hand', '', async (ui) => {
  await ui.library().getByRole('button', { name: 'ดวงใหม่' }).click()
  const d = ui.dialog(), search = d.locator('[data-field=place-search]')
  await search.fill('เฉลิม')
  await d.getByText('ข้อมูลอำเภอจาก GeoNames').waitFor()
  assert.deepEqual((await d.getByRole('option').allInnerTexts()).slice(0, 2), ['เฉลิมพระเกียรติ สระบุรี', 'เฉลิมพระเกียรติ นครราชสีมา'])
  await d.getByRole('option').nth(1).click()
  await d.getByText(/เฉลิมพระเกียรติ นครราชสีมา$/).waitFor()
  assert.equal(await d.getByRole('option', { name: 'นครราชสีมา', exact: true }).getAttribute('aria-selected'), 'true')
  assert.equal(await ui.calls('PlacesOnline'), 0, 'nothing went online')

  await search.fill('London')
  await d.getByText(/^ไม่พบอำเภอหรือเขตในไทย/).waitFor()
  await d.getByRole('button', { name: /ทางอินเทอร์เน็ต$/ }).click()
  await d.getByText('© OpenStreetMap contributors').waitFor()
  await d.getByRole('option').first().click() // came without a timezone
  await d.getByText('เลือกเขตเวลาของสถานที่นี้').waitFor()
  assert.ok(await d.getByRole('button', { name: 'ดูอย่างเดียว' }).isDisabled())
  await d.locator('[data-field=timezone]').selectOption('Europe/London')
  await d.locator('[data-field=lat]').fill('95')
  await d.getByText('ละติจูดต้องเป็น -90 ถึง 90').waitFor()
  await d.locator('[data-field=lat]').fill('๕๑.๕๐๗๔') // Thai digits are digits
  await d.locator('[data-field=place]').fill('ลอนดอน') // only a label
  await ui.press('ดูอย่างเดียว')
  await ui.s().getByText(/ลอนดอน$/).waitFor()
  await ui.button('แก้ไข').click()
  assert.equal(await d.locator('[data-field=timezone]').inputValue(), 'Europe/London', 'it opens where it was left')
  await d.getByRole('radio', { name: 'ต่างประเทศ' }).check({ force: true })
  await d.getByRole('option', { name: /^Tokyo/ }).click()
  await d.getByText(/Tokyo$/).last().waitFor()
})

step('sheet: closed half-way, it is still there', '', async (ui) => {
  const start = async () => { await ui.library().getByRole('button', { name: 'ดวงใหม่' }).click(); await ui.dialog().waitFor() }
  await start()
  await ui.fill({ name: 'ยังไม่เสร็จ', year: 2510 })
  await ui.page.keyboard.press('Escape')
  await start()
  assert.equal(await ui.dialog().locator('[data-field=name]').inputValue(), 'ยังไม่เสร็จ')
  await ui.dialog().getByRole('button', { name: 'ล้าง' }).click()
  assert.equal(await ui.dialog().getByRole('spinbutton', { name: 'ปี พ.ศ.' }).getAttribute('aria-valuetext'), '2540')
  await ui.page.keyboard.press('Escape')
  await ui.open('ตัวอย่าง ก')
  await ui.button('แก้ไข').click()
  await ui.fill({ hour: 3 })
  await ui.dialog().getByRole('button', { name: 'ยกเลิก' }).click()
  await ui.s().getByText('เวลา 08:20 น.').waitFor()
  assert.equal(await ui.s().locator('[data-save]').count(), 0, 'nothing has changed')
})

step('natal: selection, divisions, lists', '', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  const [s, panel] = [ui.s(), ui.panel()]
  await s.locator('[data-badge=nMars]').click()
  assert.equal(await panel.locator('[data-row].on').getAttribute('data-row'), 'Mars')
  await panel.locator('[data-row=Venus]').click()
  assert.equal(await s.locator('[data-badge][aria-pressed=true]:visible').getAttribute('data-badge'), 'nVenus')
  await panel.locator('.fold.open').getByText('นักษัตร').waitFor()
  await s.locator('[data-badge=nVenus]').press('Enter')
  assert.equal(await panel.locator('[data-row].on').count(), 0)

  await ui.radio('มุม')
  const list = () => panel.locator('[data-aspect]').evaluateAll((all) => all.map((x) => x.dataset.aspect).join())
  const before = await list()
  await s.locator('[data-division=d9]').click()
  assert.notEqual(await list(), before)
  await ui.button('จักรเต็ม').click()
  await ui.radio('ราศี')
  assert.equal(await list(), before)
  await ui.button('จักรย่อ').click()
  // The three small wheels show three different divisions.
  const wheels = await s.locator('.thumbs svg').evaluateAll((all) => all.map((x) => x.getAttribute('aria-label').split(': ')[1]))
  assert.equal(new Set(wheels).size, 3)

  await ui.radio('ตาราง')
  const table = () => text(panel.locator('table').first())
  const d1 = await table()
  await s.locator('[data-division=d9]').click()
  assert.notEqual(await table(), d1)
  await s.locator('[data-division=d1]').click()

  await ui.radio('โยค')
  assert.ok(await panel.locator('.yogas li').count() > 3)
  await ui.radio('ทศา')
  const period = panel.locator('.period').nth(1)
  await period.click()
  assert.equal(await period.getAttribute('aria-expanded'), 'true')
  assert.equal(await panel.locator('.fold.open dt').count(), 9)
})

step('natal: the first chart opens by itself, and a double click saves once', '', async (ui) => {
  await ui.nav('ดวงกำเนิด')
  await ui.s().getByRole('heading', { level: 1, name: 'ตัวอย่าง ก' }).waitFor()
  await ui.open('ตัวอย่าง ข')
  await ui.change({ hour: 7 }, 'ดูอย่างเดียว')
  await ui.s().getByText('เวลา 07:45 น.').waitFor()
  await ui.nav('ทักษา')
  await ui.nav('ดวงกำเนิด')
  await ui.s().getByText('เวลา 07:45 น.').waitFor()
  await ui.button('บันทึกการแก้ไข').dblclick()
  await saved(ui)
  assert.equal(await ui.calls('SavePerson'), 1)
  await ui.library().getByText('บันทึกไว้ 7 ดวง').waitFor()
})

const side = (ui, i) => ui.s().locator(`[data-side="${i}"]`)
const choose = async (ui, i, person) => {
  await side(ui, i).locator('.slot').click()
  await ui.s().locator('[popover]:popover-open').getByRole('button', { name: person }).click()
}
const pickTwo = async (ui) => {
  await ui.nav('ดวงสมพงษ์')
  await choose(ui, 0, /ตัวอย่าง ก/)
  await choose(ui, 1, /ตัวอย่าง ข/)
  await ui.s().locator('.points').first().waitFor()
}

step('compare: saved and typed people, swap', '', async (ui) => {
  await ui.nav('ดวงสมพงษ์')
  await choose(ui, 0, /ตัวอย่าง ก/)
  await choose(ui, 1, 'กรอกเอง')
  await ui.fill({ name: 'คู่ทดสอบ', year: 2538, month: 11, day: 8, hour: 19, minute: 45 })
  await ui.press('ใช้ข้อมูลนี้')
  await ui.s().locator('.points').first().waitFor()
  assert.equal(await ui.s().locator('.points').count(), 8)
  const sum = (await ui.s().locator('.points').allInnerTexts()).reduce((n, t) => n + parseFloat(t), 0)
  await ui.s().locator('.score b').getByText(String(sum), { exact: true }).waitFor()
  await ui.button('สลับฝ่าย').click()
  await side(ui, 0).getByText('คู่ทดสอบ').waitFor()
  assert.ok(await ui.panel().locator('[data-aspect]').count() > 3)
  assert.equal(await ui.calls('SavePerson'), 0)
  await ui.pick('ดาวรวมกลุ่ม') // from the library, on the first side
  await side(ui, 0).getByText('ดาวรวมกลุ่ม').waitFor()
})

step('compare: follows edited and deleted people', '', async (ui) => {
  await pickTwo(ui)
  await ui.open('ตัวอย่าง ก')
  await ui.change({ name: 'ตัวอย่าง ก แก้', hour: 23, year: 2540 })
  await saved(ui)
  await ui.nav('ดวงสมพงษ์')
  await side(ui, 0).getByText('ตัวอย่าง ก แก้').waitFor()
  await side(ui, 0).getByText('25 กรกฎาคม 2540 เวลา 23:20 น.').waitFor()
  assert.equal(await ui.calls('Compare'), 2)
  await ui.button('ส่งออก').click()
  await ui.page.locator('[data-run]').click()
  await ui.page.getByText('ส่งออกเรียบร้อย').waitFor()
  assert.equal(await ui.page.evaluate(() => `${window.exports[0].a.year} ${window.exports[0].a.hour}`), '1997 23')
  await ui.dialog().getByRole('button', { name: 'ปิด', exact: true }).click()

  await ui.library().getByRole('button', { name: 'ลบ ตัวอย่าง ข' }).click({ force: true })
  await ui.dialog().getByRole('button', { name: 'ลบดวง' }).click()
  await ui.library().getByText('บันทึกไว้ 6 ดวง').waitFor()
  await side(ui, 1).getByText('ตัวอย่าง ข ถูกลบออกจากคลังแล้ว เลือกคนใหม่').waitFor()
  assert.equal(await ui.s().locator('.points').count(), 0)
  assert.ok(await ui.button('ส่งออก').isDisabled())
  await choose(ui, 1, /ปีใหม่/)
  await ui.s().locator('.points').first().waitFor()
  assert.equal(await side(ui, 1).getByText('ถูกลบออกจากคลังแล้ว').count(), 0)
})

step('compare: a failure leaves no old pair', '', async (ui) => {
  await pickTwo(ui)
  await ui.page.evaluate(() => window.mockFailing.push('Compare'))
  await ui.button('สลับฝ่าย').click()
  await ui.s().getByRole('alert').waitFor()
  assert.equal(await ui.s().locator('.points').count(), 0)
  assert.ok(await ui.button('ส่งออก').isDisabled())
  await ui.button('ลองอีกครั้ง').click()
  await ui.s().getByRole('alert').waitFor()
  assert.equal(await ui.calls('Compare'), 3)
})

const searching = async (ui) => { await ui.nav('ดาวจร'); await ui.radio('ค้นหาเหตุการณ์') }
const found = (ui) => ui.panel().getByRole('heading', { name: /^พบ \d+ เหตุการณ์/ })
const start = (ui) => ui.panel().getByRole('button', { name: 'เริ่มค้นหา' })

step('scanner: cancel, run, open one, export ICS', '?slow=40', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await searching(ui)
  await start(ui).click()
  await ui.panel().getByRole('progressbar').waitFor()
  await ui.panel().getByRole('button', { name: 'ยกเลิก' }).click()
  await ui.panel().getByText('ยกเลิกแล้ว').waitFor()
  assert.equal(await ui.panel().getByRole('alert').count(), 0, 'cancelling is not an error')
  await ui.panel().getByRole('button', { name: '3 เดือน' }).click()
  await start(ui).click()
  await found(ui).waitFor()
  await ui.panel().getByText('24 ธ.ค. 2569 ถึง 24 มี.ค. 2570', { exact: true }).waitFor()
  await ui.panel().getByRole('button', { name: 'ส่งออก' }).click()
  const dialog = ui.dialog()
  await dialog.getByRole('radio', { name: 'ปฏิทิน (ICS)' }).check({ force: true })
  await dialog.locator('[data-run]').click()
  await dialog.getByText('ส่งออกเรียบร้อย').waitFor()
  const [sent] = await ui.page.evaluate(() => window.exports)
  assert.equal(sent.format, 'ics')
  assert.ok(sent.scan.events.length > 0)
  await dialog.getByRole('button', { name: 'ปิด', exact: true }).click()
  await ui.panel().getByRole('button', { name: /^ดูบนจักร/ }).first().click()
  await ui.s().getByText('01:06 น.').waitFor()
  await ui.radio('ดาวและเหตุการณ์')
  await ui.radio('ค้นหาเหตุการณ์')
  assert.equal(await found(ui).count(), 1, 'the results are still there')

  // The last day cannot be before the first one.
  await ui.panel().getByRole('button', { name: 'ถึง', exact: false }).first().click()
  await ui.wheel(ui.panel().locator('[popover]:popover-open'), 'ปี พ.ศ.', 2560)
  await ui.page.keyboard.press('Escape')
  await ui.panel().getByText('วันสิ้นสุดต้องอยู่หลังวันเริ่ม').waitFor()
  assert.ok(await start(ui).isDisabled())
  await ui.panel().getByRole('button', { name: '1 ปี' }).click()
  for (const body of ['อาทิตย์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์', 'ราหู', 'เกตุ', 'มฤตยู']) await ui.panel().getByRole('checkbox', { name: body }).uncheck({ force: true })
  await ui.panel().getByText('เลือกดาวอย่างน้อยหนึ่งดวง').waitFor()
})

step('scanner: the sky without a person', '', async (ui) => {
  await searching(ui)
  await start(ui).click()
  await found(ui).waitFor()
  assert.equal(await ui.panel().locator('.found', { hasText: 'เรือน' }).count(), 0)
  assert.equal(await ui.panel().getByRole('button', { name: 'ส่งออก' }).count(), 0)
  await ui.panel().getByText(/^เทียบกับดวงก่อนค้นหา/).waitFor()
  await ui.pick('ตัวอย่าง ก')
  await found(ui).waitFor({ state: 'detached' }) // another question
})

step('scanner: saving goes on, a new chart cancels', '?slow=250', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await ui.change({ name: 'ตัวอย่าง ก แก้' }, 'ดูอย่างเดียว')
  await searching(ui)
  await start(ui).click()
  await ui.panel().getByRole('progressbar').waitFor()
  await ui.nav('ดวงกำเนิด')
  await ui.button('บันทึกการแก้ไข').click()
  await saved(ui)
  await ui.nav('ดาวจร')
  assert.equal(await ui.panel().getByRole('progressbar').count(), 1, 'saving does not stop it')
  assert.equal(await ui.calls('CancelScan'), 0)
  await ui.pick('ตัวอย่าง ข')
  await ui.page.waitForFunction(() => window.mockCalls.includes('CancelScan'))
  await start(ui).click()
  await ui.panel().getByRole('progressbar').waitFor()
  await ui.page.waitForTimeout(400)
  assert.equal(await ui.panel().getByRole('alert').count(), 0, 'the old scan is not in the way')
  await ui.pick('เอมิลี ทดลอง')
  await ui.page.waitForTimeout(1200)
  assert.equal(await ui.calls('CancelScan'), 2)
  assert.equal(await ui.panel().getByText('ยกเลิกแล้ว').count(), 0)
  assert.ok(await start(ui).isEnabled())
})

step('taksa: ages, centre years, name check', '', async (ui) => {
  await ui.nav('ทักษา')
  await ui.s().getByRole('heading', { level: 1, name: 'ตัวอย่าง ก' }).waitFor()
  const s = ui.s(), slider = s.locator('[data-field=age]')
  const cellOf = (place) => s.locator(`[data-place=${place}]`).getAttribute('data-cell')
  const birth = await cellOf('บริวาร')
  await ui.button('อายุปัจจุบัน').click()
  assert.equal(await text(s.locator('[data-age]')), '35', 'born July 1992, so the 35th year is running')
  await s.getByText('25 ก.ค. 2569 ถึง 24 ก.ค. 2570').waitFor()
  assert.notEqual(await cellOf('บริวาร'), birth)
  let centres = 0
  for (let a = 1; a <= 9; a++) {
    await slider.fill(String(a))
    centres += await s.getByText(/ตกกลางตาราง/).count()
  }
  assert.equal(centres, 1, 'one centre year in nine')
  await s.getByRole('button', { name: 'อายุมากขึ้น 1 ปี' }).click()
  assert.equal(await text(s.locator('[data-age]')), '10')
  await ui.button('ทักษาเดิม').click()
  assert.equal(await cellOf('บริวาร'), birth)

  await ui.radio('ตรวจชื่อ')
  await ui.panel().locator('[data-field=check-name]').fill('ณัฐ X')
  await ui.panel().getByText('มีอักษรกาลกิณี ณ ฐ').waitFor()
  assert.equal(await ui.panel().locator('.tiles .bad').count(), 2)
  await ui.panel().getByText(/ไม่ใช่อักษรไทย.*X/).waitFor()
  await ui.panel().locator('[data-field=check-name]').fill('')
  await ui.panel().getByText(/พิมพ์ชื่อเพื่อดู/).waitFor()
  await ui.radio('เสวยอายุ')
  await ui.panel().locator('.period').first().click()
  assert.equal(await ui.panel().locator('.fold.open dt').count(), 8)
  await ui.pick('คุณทวด')
  await s.getByText(/เกิดก่อน 06:00 น\./).waitFor()
})

step('saving keeps results, typed names and ages; another person does not', '', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await ui.nav('ทักษา')
  await ui.radio('ตรวจชื่อ')
  await ui.panel().locator('[data-field=check-name]').fill('ชื่อลูกที่คิดไว้')
  await ui.s().locator('[data-field=age]').fill('50')
  await searching(ui)
  await start(ui).click()
  await found(ui).waitFor()

  await ui.nav('ดวงกำเนิด')
  await ui.change({ name: 'ตัวอย่าง ก แก้' }, 'ดูอย่างเดียว')
  await ui.button('บันทึกเป็นดวงใหม่').click()
  await saved(ui)
  await ui.library().getByText('บันทึกไว้ 8 ดวง').waitFor()
  await ui.nav('ดาวจร')
  assert.equal(await found(ui).count(), 1, 'the results are still there')
  await ui.panel().getByRole('button', { name: 'ส่งออก' }).click()
  await ui.page.locator('[data-run]').click()
  await ui.page.getByText('ส่งออกเรียบร้อย').waitFor()
  assert.deepEqual(await ui.page.evaluate(() => [window.exports[0].a.name, window.exports[0].scan.natal.birth.name]), ['ตัวอย่าง ก แก้', 'ตัวอย่าง ก แก้'], 'under the new name')
  await ui.dialog().getByRole('button', { name: 'ปิด', exact: true }).click()
  await ui.nav('ทักษา')
  assert.equal(await ui.panel().locator('[data-field=check-name]').inputValue(), 'ชื่อลูกที่คิดไว้')
  assert.equal(await text(ui.s().locator('[data-age]')), '50')

  await ui.pick('ตัวอย่าง ข')
  await ui.s().getByRole('heading', { level: 1, name: 'ตัวอย่าง ข' }).waitFor()
  assert.equal(await ui.panel().locator('[data-field=check-name]').inputValue(), 'ตัวอย่าง ข')
  assert.equal(await ui.s().locator('[data-age]').count(), 0)
  await ui.nav('ดาวจร')
  assert.equal(await found(ui).count(), 0, 'the results of another person are gone')
})

step('twins: the same birth is still another person', '', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await ui.change({ name: 'แฝดน้อง' }, 'ดูอย่างเดียว')
  await ui.button('บันทึกเป็นดวงใหม่').click()
  await saved(ui)
  await ui.nav('ทักษา')
  await ui.radio('ตรวจชื่อ')
  await ui.panel().locator('[data-field=check-name]').fill('ชื่อที่คิดไว้')
  await ui.pick('ตัวอย่าง ก')
  await ui.s().getByRole('heading', { level: 1, name: 'ตัวอย่าง ก' }).waitFor()
  assert.equal(await ui.panel().locator('[data-field=check-name]').inputValue(), 'ตัวอย่าง ก')
})

step('library: search, delete, import', '', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  const l = ui.library()
  await l.locator('[data-field=search]').fill('สงขลา')
  await l.getByText('พบ 1 ดวง').waitFor()
  await l.locator('[data-field=search]').fill('ไม่มีแน่')
  await l.getByText('ไม่พบดวงที่ตรงกับคำค้น').waitFor()
  await l.locator('[data-field=search]').fill('')
  const bin = l.getByRole('button', { name: 'ลบ ตัวอย่าง ก' })
  await bin.click({ force: true })
  await ui.dialog().getByRole('button', { name: 'ยกเลิก' }).click()
  await bin.click({ force: true })
  await ui.page.keyboard.press('Escape')
  await ui.dialog().waitFor({ state: 'detached' })
  assert.equal(await ui.calls('DeletePerson'), 0)
  await bin.click({ force: true })
  await ui.dialog().getByRole('button', { name: 'ลบดวง' }).click()
  await l.getByText('บันทึกไว้ 6 ดวง').waitFor()
  await ui.button('บันทึก').waitFor() // still on screen, but no longer saved

  assert.equal(await ui.calls('OldDatabases'), 0, 'nobody looked for old files yet')
  await menu(ui)
  await ui.page.getByRole('button', { name: 'นำเข้าจากโปรแกรมเดิม' }).click()
  const d = ui.dialog()
  await d.getByText(/astrology\.db$/).waitFor()
  assert.equal(await ui.calls('ImportOld'), 0)
  await d.getByRole('button', { name: 'นำเข้า' }).click()
  await d.getByText('ข้ามเพราะข้อมูลใช้ไม่ได้').waitFor()
  assert.deepEqual(await d.locator('.counts dd').allInnerTexts(), ['12', '3', '2', '1'])
})

step('library: a drawer in a small window', '', async (ui) => {
  await ui.page.setViewportSize({ width: 960, height: 640 })
  const opener = ui.page.getByRole('button', { name: 'คลังดวง' })
  await ui.library().waitFor({ state: 'hidden' })
  await opener.click()
  await ui.pick('ตัวอย่าง ข')
  await ui.s().getByText('เทียบกับ ตัวอย่าง ข').waitFor()
  await ui.library().waitFor({ state: 'hidden' })
  await opener.click()
  await ui.library().waitFor()
  await ui.page.mouse.click(500, 300)
  await ui.library().waitFor({ state: 'hidden' })
})

step('errors: shown as they are, with a retry', '?fail=Read,CheckName', async (ui) => {
  await ui.pick('ตัวอย่าง ก')
  await ui.s().getByRole('alert').getByText('ทำงานไม่สำเร็จ').waitFor()
  await ui.s().getByRole('heading', { level: 1, name: 'ตัวอย่าง ก' }).waitFor()
  await ui.button('ลองอีกครั้ง').click()
  await ui.s().getByRole('alert').waitFor()
  await ui.button('แก้ไขข้อมูลเกิด').click()
  assert.equal(await ui.dialog().locator('[data-field=name]').inputValue(), 'ตัวอย่าง ก', 'the sheet has what could not be read')
  await ui.dialog().getByText(/ทำงานไม่สำเร็จ/).first().waitFor()
  await ui.dialog().getByRole('button', { name: 'บันทึกการแก้ไข', disabled: true }).waitFor()
  await ui.page.keyboard.press('Escape')
  await ui.page.evaluate(() => window.mockFailing.shift())
  await ui.button('ลองอีกครั้ง').click()
  await ui.s().getByText('เสาร์ 25 กรกฎาคม 2535').waitFor()
  await ui.nav('ทักษา')
  await ui.radio('ตรวจชื่อ')
  await ui.panel().getByRole('alert').waitFor()
})

step('errors: start failure', '?fail=Names', async (ui) => {
  await ui.page.getByRole('alert').getByText('ทำงานไม่สำเร็จ').waitFor()
  await ui.page.evaluate(() => window.mockFailing.shift())
  await ui.page.getByRole('button', { name: 'ลองอีกครั้ง' }).click()
  await ui.s().getByText('24 ธันวาคม 2569').waitFor()
})

step('natal: a save error belongs to one chart', '?fail=SavePerson', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await ui.change({ hour: 9 })
  await ui.s().getByRole('alert').getByText('ทำงานไม่สำเร็จ').waitFor()
  await ui.open('ตัวอย่าง ข')
  assert.equal(await ui.s().getByRole('alert').count(), 0)
})

step('natal: a save that ends after the next person was opened', '?late=SavePerson:900', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await ui.change({ hour: 9 }, 'ดูอย่างเดียว')
  await ui.button('บันทึกการแก้ไข').click()
  await ui.open('ตัวอย่าง ข')
  await ui.page.locator('.notice.shown').getByText('บันทึก ตัวอย่าง ก แล้ว').waitFor()
  await saved(ui)
  await ui.change({ hour: 10 }, 'ดูอย่างเดียว')
  await ui.button('บันทึกการแก้ไข').click()
  await saved(ui)
  await ui.library().getByText('บันทึกไว้ 7 ดวง').waitFor()
  await ui.s().getByText('เวลา 10:45 น.').waitFor()
  await ui.open('ตัวอย่าง ก')
  await ui.s().getByText('เวลา 09:20 น.').waitFor()
})

step('natal: a save that fails after the next person was opened is still told', '?late=SavePerson:700&fail=SavePerson', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await ui.change({ hour: 9 }, 'ดูอย่างเดียว')
  await ui.button('บันทึกการแก้ไข').click()
  await ui.open('ตัวอย่าง ข')
  await ui.page.locator('.notice.shown').getByText(/^บันทึก ตัวอย่าง ก ไม่สำเร็จ/).waitFor()
  assert.equal(await ui.s().getByRole('alert').count(), 0)
})

step('time: the offsets of Go, not of the browser', '', async (ui) => {
  await ui.open('ปีใหม่ สมมติ')
  await ui.button('แก้ไข').click()
  await ui.fill({ year: 2569, month: 3, day: 8, hour: 2, minute: 30 })
  await ui.dialog().getByText(/^เวลานี้ไม่มีอยู่จริง/).waitFor() // Go says so
  assert.ok(await ui.dialog().getByRole('button', { name: 'ดูอย่างเดียว' }).isDisabled())
  await ui.page.keyboard.press('Escape')

  await ui.nav('ดาวจร')
  const s = ui.s()
  const go = async (date) => {
    await s.locator('[data-shown]').click()
    const wheels = s.locator('[popover]:popover-open')
    for (const [name, digits] of Object.entries(date)) await ui.wheel(wheels, name, digits)
    await ui.page.keyboard.press('Escape')
  }
  await go({ 'วันที่': 1, 'เดือน': 11, 'ชั่วโมง': '01', 'นาที': 30 })
  await s.getByText('01:30 น. America/New_York (UTC−04:00)').waitFor() // the first of the two
  await s.locator('[data-shown]', { hasText: '1 พฤศจิกายน 2569' }).waitFor()
  await go({ 'วันที่': 8, 'เดือน': '03', 'ชั่วโมง': '02' })
  await s.getByText('03:30 น. America/New_York (UTC−04:00)').waitFor() // 02:30 was jumped over
  assert.equal(await ui.calls('ZoneOffsets'), 2, 'one question for each timezone')
})

step('time: no chart is shown in a timezone that could not be read', '', async (ui) => {
  await ui.library().getByText('บันทึกไว้ 7 ดวง').waitFor()
  await ui.page.evaluate(() => window.mockFailing.push('ZoneOffsets'))
  await ui.pick('เอมิลี ทดลอง')
  await ui.s().getByRole('alert').getByText('ทำงานไม่สำเร็จ').waitFor()
  assert.equal(await ui.s().locator('[data-badge]:visible').count(), 0)
})

step('natal: another person who cannot be read does not leave the old chart', '', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await ui.button('แก้ไข').click()
  await ui.dialog().getByRole('radio', { name: 'พิกัด' }).check({ force: true })
  await ui.dialog().locator('[data-field=timezone]').selectOption('Asia/Tokyo') // the browser knows it, the mock does not
  await ui.dialog().getByText(/^ไม่รู้จักเขตเวลานี้/).waitFor()
  await ui.dialog().getByRole('button', { name: 'ยกเลิก' }).click()
  await ui.s().getByRole('heading', { level: 1, name: 'ตัวอย่าง ก' }).waitFor() // the same person stays
  assert.equal(await ui.s().getByRole('alert').count(), 0, 'nothing is wrong with what is there now')
  await ui.page.evaluate(() => window.mockFailing.push('Read'))
  await ui.pick('ตัวอย่าง ข')
  await ui.s().getByRole('alert').getByText('ทำงานไม่สำเร็จ').waitFor()
  await ui.s().getByRole('heading', { level: 1, name: 'ตัวอย่าง ข' }).waitFor()
  assert.equal(await ui.panel().locator('[data-row]').count(), 0)
})

step('library: a damaged file', '?library=damaged', async (ui) => {
  const l = ui.library()
  await l.getByRole('heading', { name: 'ไฟล์คลังดวงเสียหาย' }).waitFor()
  await l.getByText('อ่านรายชื่อไม่ได้').waitFor()
  await l.getByText(/Aetox Astro\\charts\.db$/).waitFor()
  assert.equal(await l.getByRole('alert').count(), 1, 'said once')
  assert.deepEqual(await unreadable(ui.page), [])
  await ui.panel().locator('[data-row=Sun]').getByText('ธนู').waitFor() // the sky does not need it
  const reset = l.getByRole('button', { name: 'เก็บไฟล์เดิมและเริ่มคลังใหม่' })
  await reset.click()
  await ui.dialog().getByRole('button', { name: 'ยกเลิก' }).click()
  assert.equal(await ui.calls('ResetLibrary'), 0, 'nothing happens without a yes')
  await reset.click()
  await ui.dialog().getByRole('button', { name: 'เริ่มคลังใหม่' }).dblclick()
  await l.getByRole('heading', { name: 'เริ่มคลังดวงใหม่แล้ว' }).waitFor()
  await l.getByText(/charts-damaged-2026-12-24-131700\.db$/).waitFor()
  await l.getByText('บันทึกไว้ 0 ดวง').waitFor()
  assert.equal(await ui.calls('ResetLibrary'), 1)
  assert.deepEqual(await unreadable(ui.page), [])
  await l.getByRole('button', { name: 'ปิดข้อความนี้' }).click()
  assert.equal(await l.getByRole('heading', { name: 'เริ่มคลังดวงใหม่แล้ว' }).count(), 0)
})

step('library: a file that breaks later, from the save button', '', async (ui) => {
  await pickTwo(ui)
  await ui.open('ตัวอย่าง ก')
  await ui.change({ hour: 9 })
  await saved(ui)
  await ui.page.evaluate(() => { window.mockLibrary.state = 'damaged' })
  await ui.change({ hour: 11 })
  const l = ui.library()
  await l.getByRole('heading', { name: 'ไฟล์คลังดวงเสียหาย' }).waitFor()
  assert.equal(await ui.page.getByRole('alert').count(), 1)
  assert.equal(await ui.page.locator('.notice.shown').count(), 0, 'nothing still says that it was saved')
  // Calculating and exporting go on.
  await ui.change({ hour: 10 }, 'ดูอย่างเดียว')
  await ui.s().getByText('เวลา 10:20 น.').waitFor()
  await ui.button('ส่งออก').click()
  await ui.page.locator('[data-run]').click()
  await ui.page.getByText('ส่งออกเรียบร้อย').waitFor()
  await ui.page.keyboard.press('Escape')
  await l.getByRole('button', { name: 'เก็บไฟล์เดิมและเริ่มคลังใหม่' }).click()
  await ui.dialog().getByRole('button', { name: 'เริ่มคลังใหม่' }).click()
  await l.getByText(/charts-damaged-/).waitFor()
  await ui.button('บันทึก').click() // a new person of the new library
  await saved(ui)
  await l.getByText('บันทึกไว้ 1 ดวง').waitFor()
  await ui.nav('ดวงสมพงษ์') // chosen people stay, but have no place in the new library
  await side(ui, 0).getByText('เวลา 09:20 น.').waitFor()
})

for (const [state, title] of Object.entries({
  locked: 'ไฟล์คลังดวงถูกโปรแกรมอื่นใช้อยู่', readonly: 'ไฟล์คลังดวงเขียนไม่ได้',
  newer: 'ไฟล์คลังดวงมาจากโปรแกรมรุ่นใหม่กว่า', other: 'เปิดไฟล์คลังดวงไม่ได้',
})) {
  step(`library: a file that is ${state}`, `?library=${state}`, async (ui) => {
    const l = ui.library()
    await l.getByRole('heading', { name: title }).waitFor()
    assert.equal(await l.getByRole('button', { name: /เริ่มคลังใหม่/ }).count(), 0, 'only a damaged file is put aside')
    await ui.page.evaluate(() => { window.mockLibrary.state = 'ok' })
    await l.getByRole('button', { name: 'ลองอีกครั้ง' }).click()
    await l.getByText('บันทึกไว้ 7 ดวง').waitFor()
    await l.getByRole('heading', { name: title }).waitFor({ state: 'detached' })
    await ui.open('ตัวอย่าง ก')
    await ui.page.evaluate((s) => { window.mockLibrary.state = s }, state)
    await ui.change({ hour: 9 })
    await l.getByRole('heading', { name: title }).waitFor()
    await ui.page.evaluate(() => { window.mockLibrary.state = 'ok' })
    await l.getByRole('button', { name: 'ลองอีกครั้ง' }).click()
    await l.getByRole('heading', { name: title }).waitFor({ state: 'detached' })
    await ui.button('บันทึกการแก้ไข').click()
    await saved(ui)
    assert.equal(await ui.page.getByRole('alert').count(), 0)
    assert.equal(await ui.calls('ResetLibrary'), 0)
  })
}

step('keys: the menu and a new chart, also on a Thai keyboard', '', async (ui) => {
  const press = (code, key) => ui.page.evaluate(([code, key]) => document.body.dispatchEvent(new KeyboardEvent('keydown', { code, key, bubbles: true, cancelable: true })), [code, key])
  await ui.s().waitFor()
  await press('Digit4', 'ภ')
  await ui.s().getByRole('heading', { level: 1, name: 'ตัวอย่าง ก' }).waitFor()
  await press('Digit1', 'ๅ')
  await ui.s().locator('[data-shown]').waitFor()
  await press('KeyN', 'ื')
  await ui.dialog().waitFor()
  await press('Digit3', '-')
  assert.equal(await ui.page.locator('nav [aria-current]').innerText(), 'ดาวจร', 'not behind the sheet')
  const day = ui.dialog().getByRole('spinbutton', { name: 'วันที่' })
  await day.evaluate((e) => ['Digit1', 'Digit4'].forEach((code) => e.dispatchEvent(new KeyboardEvent('keydown', { code, key: 'ภ', bubbles: true, cancelable: true }))))
  assert.equal(await day.getAttribute('aria-valuetext'), '14')
})

step('motion: none when Windows asks for none', '', async (ui) => {
  await ui.radio('ปี')
  await ui.s().locator('[data-step=next]').click()
  await ui.page.waitForTimeout(80)
  assert.match(await shownDate(ui), /24 ธันวาคม 2570/)
}, { reducedMotion: 'reduce' })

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

step('theme: follows the system until switched, and is remembered', '', async (ui) => {
  const theme = () => ui.page.evaluate(() => document.documentElement.dataset.theme)
  assert.equal(await theme(), 'dark')
  await ui.page.emulateMedia({ colorScheme: 'light' })
  await ui.page.waitForTimeout(50)
  assert.equal(await theme(), 'light')
  await ui.page.getByRole('button', { name: 'โหมดมืด' }).click()
  await ui.page.getByRole('button', { name: 'โหมดสว่าง' }).waitFor() // the change fades in
  assert.equal(await theme(), 'dark')
  await ui.page.reload()
  assert.equal(await theme(), 'dark')
  await ui.page.getByRole('button', { name: 'โหมดสว่าง' }).click() // back to the system's own
  await ui.page.getByRole('button', { name: 'โหมดมืด' }).waitFor()
  await ui.page.emulateMedia({ colorScheme: 'dark' })
  await ui.page.waitForTimeout(50)
  assert.equal(await theme(), 'dark')
}, { colorScheme: 'dark' })

step('zoom: buttons, keys, wheel, and is remembered', '', async (ui) => {
  const group = ui.page.getByRole('group', { name: 'ขนาดหน้าจอ' }), now = () => ui.page.evaluate(() => [document.documentElement.style.zoom, localStorage.getItem('zoom')].join(' '))
  const press = (code, key) => ui.page.evaluate(([code, key]) => document.body.dispatchEvent(new KeyboardEvent('keydown', { code, key, ctrlKey: true, bubbles: true, cancelable: true })), [code, key])
  await menu(ui)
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
  await menu(ui)
  await group.getByText('70%').waitFor()
  assert.equal(await now(), '0.7 70')
  await group.getByText('70%').click()
  assert.equal(await now(), '1 100')
})

const sign = (ui) => ui.page.locator('header .version')
const updating = async (ui) => {
  await sign(ui).click()
  const dialog = ui.page.getByRole('dialog', { name: 'เกี่ยวกับโปรแกรม' })
  await dialog.waitFor()
  return dialog
}

step('update: the newest version is in use', '', async (ui) => {
  await sign(ui).getByText('รุ่น 2.0.0').waitFor()
  const dialog = await updating(ui)
  await dialog.getByText('ใช้รุ่นล่าสุดแล้ว').waitFor()
  await dialog.getByText('คัมภีร์สุริยยาตร์').waitFor()
  await dialog.getByText(/charts\.db$/).waitFor()
  await dialog.getByRole('button', { name: 'ตรวจหารุ่นใหม่' }).click()
  await ui.page.waitForFunction(() => window.mockCalls.filter((c) => c === 'CheckUpdate').length === 2)
  await dialog.getByText('ใช้รุ่นล่าสุดแล้ว').waitFor()
  assert.equal(await dialog.locator('[data-update]').count(), 0)
  await ui.page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'detached' })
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

  await halfway(ui)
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
    await halfway(ui)
    await sign(ui).getByText('มีรุ่นใหม่').waitFor()
    const dialog = await updating(ui)
    await dialog.locator('[data-update]').waitFor()
    const [warning, buttons] = [await dialog.locator('.warn').boundingBox(), await dialog.locator('.end').boundingBox()]
    assert.ok(warning.y + warning.height <= buttons.y, 'the warning is in view')
    assert.deepEqual(await unreadable(ui.page), [])
    await dialog.locator('[data-update]').click()
    await dialog.getByRole('progressbar').waitFor()
    await ui.page.waitForTimeout(250) // the button fades
    assert.deepEqual(await unreadable(ui.page), [])
  }, { colorScheme })
}

for (const colorScheme of ['light', 'dark']) {
  step(`look: text size, contrast, focus, width (${colorScheme})`, '', async (ui) => {
    await ui.open('ปิ่นปินัทธ์')
    const check = async (name) => {
      await ui.page.mouse.move(700, 2) // nothing is just turning into its hovered colour
      await ui.page.waitForTimeout(450)
      for (const width of [720, 960, 1280, 2560]) {
        await ui.page.setViewportSize({ width, height: width === 960 ? 640 : 820 })
        const over = await ui.page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
        assert.ok(over <= 0, `${name} scrolls sideways at ${width}`)
      }
      assert.deepEqual(await unreadable(ui.page), [], name)
      const unnamed = await ui.page.locator('input, select, button, [role=spinbutton]').evaluateAll((all) => all.filter((e) => e.checkVisibility({ visibilityProperty: true }) &&
        !(e.labels?.length || e.getAttribute('aria-label') || e.innerText?.trim())).map((e) => e.outerHTML))
      assert.deepEqual(unnamed, [], `${name}: every control has a label`)
      await ui.page.setViewportSize({ width: 1280, height: 820 })
    }
    for (const tab of ['ดาว', 'ตาราง', 'มุม', 'โยค', 'ทศา']) { await ui.radio(tab); await check(tab) }
    await ui.nav('ดวงสมพงษ์')
    await choose(ui, 1, /ปิ่น/)
    await ui.s().locator('.points').first().waitFor()
    await check('ดวงสมพงษ์')
    await ui.nav('ทักษา')
    await ui.button('อายุปัจจุบัน').click()
    for (const tab of ['ภูมิ', 'เสวยอายุ', 'ตรวจชื่อ']) { await ui.radio(tab); await check(tab) }
    await searching(ui)
    await start(ui).click()
    await found(ui).waitFor()
    await check('ค้นหาเหตุการณ์')
    await ui.radio('ดาวและเหตุการณ์')
    await check('ดาวจร')
    await ui.button('แก้ไข').count()
    await ui.page.keyboard.press('KeyN')
    for (const tab of ['ไทย', 'ต่างประเทศ', 'พิกัด']) { await ui.radio(tab); await check(tab) }
    await ui.page.keyboard.press('Escape')
    await ui.dialog().waitFor({ state: 'detached' })

    // Every stop of the Tab key shows where it is.
    await ui.page.evaluate(() => document.activeElement.blur())
    for (let i = 0; i < 60; i++) {
      await ui.page.keyboard.press('Tab')
      const seen = await ui.page.evaluate(() => {
        const e = document.activeElement
        if (e === document.body) return true
        const shows = (x) => x && ((getComputedStyle(x).outlineStyle !== 'none' && parseFloat(getComputedStyle(x).outlineWidth) >= 2) || (x.matches('.fld') && getComputedStyle(x).boxShadow !== 'none'))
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
