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
  // The clock of Playwright is a script, which the frame of the preview refuses like any other.
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/^Blocked script execution in 'about:(srcdoc|blank)'/.test(m.text()) && noise.push(m.text()))
  await page.clock.install({ time: NOW })
  try {
    await page.goto(base + query)
    const ui = {
      page,
      /** The screen in the middle with the bar above it, the panel on the right, the library over them, and the open dialog. */
      s: () => page.locator('main .view.on, main .topbar'),
      panel: () => page.locator('section.panel:visible'),
      /** The page with everything about a birth. */
      detail: () => page.locator('[data-screen=detail]'),
      library: () => page.locator('aside'),
      /** The library, opened when it is not there. */
      async shelf(side = 0) {
        const opener = page.locator(`.topbar [data-opener="${side}"]`)
        if (await opener.getAttribute('aria-expanded') === 'false') await opener.click()
        await this.library().evaluate((e) => Promise.allSettled(e.getAnimations().map((a) => a.finished))) // a forced click does not wait for it
        return this.library()
      },
      fresh: () => page.locator('.topbar').getByRole('button', { name: 'ดวงใหม่' }).click(),
      dialog: () => page.getByRole('dialog'),
      nav: (text) => page.getByRole('navigation').getByRole('button', { name: text }).click(),
      button: (text, exact = true) => page.locator('main .view.on, main .topbar').getByRole('button', { name: text, exact }),
      calls: (what) => page.evaluate((w) => window.mockCalls.filter((c) => c === w).length, what),
      radio: (text) => page.getByRole('radio', { name: text, exact: true }).check({ force: true }),
      /** One of a folded choice: opens its menu and takes it. */
      async choose(label, text) {
        await page.getByRole('button', { name: new RegExp(`^${label}: `) }).click()
        await page.getByRole('menuitemradio', { name: text, exact: true }).click()
        await page.getByRole('button', { name: `${label}: ${text}`, exact: true }).waitFor()
      },
      options: () => page.locator('.topbar').getByRole('button', { name: 'ตัวเลือก', exact: true }).click(),
      /** How the chart is drawn. */
      async look(text) {
        await this.options()
        await page.getByRole('menuitemradio', { name: text, exact: true }).click()
      },
      /** Opens the export: from the options of a chart, or from its own button where there are none. */
      async send() {
        if (await this.button('ส่งออก').count()) return this.button('ส่งออก').click()
        await this.options()
        await page.getByRole('menuitem', { name: 'ส่งออก', exact: true }).click()
      },
      async pick(person, side = 0) { await (await this.shelf(side)).locator('li button.open', { hasText: person }).click() },
      /** The sky without anybody. */
      async alone() {
        await this.nav('ดาวจร')
        await (await this.shelf()).getByRole('button', { name: 'ดาวจรอย่างเดียว', exact: true }).click()
      },
      /** Taksa, or a wheel, of the birth. */
      async leaf(key) {
        await this.nav('ดวงกำเนิด')
        await page.locator(`[data-division=${key}]`).click()
      },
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
  await named(ui, 'ตัวอย่าง ก') // while it opens, the sheet cannot be closed
  await ui.page.keyboard.press('KeyN')
  await ui.dialog().waitFor()
  await ui.fill({ day: 5 })
  await ui.page.keyboard.press('Escape')
  await ui.dialog().waitFor({ state: 'detached' })
}
const shownDate = (ui) => text(ui.s().locator('[data-shown]'))
/** Whose chart the bar names. */
const named = (ui, person) => ui.page.locator('.topbar').getByRole('heading', { level: 1, name: person }).waitFor()
const saved = (ui) => ui.s().locator('[data-save]').waitFor({ state: 'detached' })

step('space: shows the real sky and loads in parts', '?empty', async (ui) => {
  const { page } = ui
  const read = () => page.evaluate(() => performance.getEntriesByType('resource').some((e) => e.name.includes('/space/shaders')))
  await ui.nav('ดาวจร')
  assert.equal(await read(), false, 'nothing of it is read before it is wanted')
  await ui.look('3 มิติ')
  const space = ui.s().locator('.space')
  await space.locator('canvas').waitFor()
  assert.equal(await space.locator('[data-world]').count(), 10)
  await space.locator('[data-world=Jupiter]').press('Enter')
  await space.getByText(/^70[23]\.\d ล้าน กม\.$/).waitFor() // JPL Horizons: 703.2
  await space.getByText('สิงห์ 2°3', { exact: false }).waitFor()
  await space.locator('[data-pace]', { hasText: 'พักร' }).waitFor()
  await space.getByText(/^มนท์ ใน \d+ วัน$/).waitFor()
  assert.equal(await space.locator('.paces li').count(), 4)
  // Suriyayat is there at first; Lahiri is the real sky.
  assert.match(await text(space.locator('[data-world=Sun]')), /12[34]°/)
  await ui.choose('ตำแหน่งดาว', 'ลาหิรี')
  await space.getByText('126°').waitFor()
  await space.locator('[data-pace]', { hasText: 'พักร' }).waitFor()
  await ui.choose('มุมมอง', 'ยึดโลก')
  // The Earth stands still in the middle while the days go by, and the picture turns about it.
  const earth = async () => { await page.waitForTimeout(2500); const b = await space.locator('.earth').boundingBox(); return [b.x + b.width / 2, b.y] }
  const held = await earth()
  await ui.s().locator('[data-step=next]').click()
  await space.locator('canvas').press('ArrowLeft')
  const later = await earth()
  assert.ok(Math.hypot(later[0] - held[0], later[1] - held[1]) < 2, `the Earth stays: ${held} ${later}`)
  const box = await space.boundingBox()
  assert.ok(Math.abs(held[0] - box.x - box.width / 2) < 2, 'and in the middle')
  await ui.choose('มุมมอง', 'จากโลก')
  await ui.choose('มุมมอง', 'ใกล้ดาว')
  await space.locator('[data-world=Rahu]').evaluate((e) => e.click())
  await space.getByText(/ไม่ใช่ดวงดาว/).waitFor()
  await page.keyboard.press('Escape')
  await ui.nav('สมพงษ์')
  await space.waitFor({ state: 'detached' }) // it rests while nobody looks
  await ui.nav('ดาวจร')
  await ui.look('ย่อ')
  await space.waitFor({ state: 'detached' })
})

step('space: shows the chart itself, never a divided one', '', async (ui) => {
  await ui.nav('ดวงกำเนิด')
  await ui.pick('ตัวอย่าง ก')
  const wheel = (name) => ui.s().locator(`[data-division=${name}]`)
  /** The wheel that the details tell of; there and back. */
  const told = async (name) => {
    await ui.button('รายละเอียด').click()
    assert.ok(await ui.detail().getByRole('radio', { name, exact: true }).isChecked(), name)
    await ui.button('กลับไปที่ผัง').click()
    await ui.detail().waitFor({ state: 'detached' })
  }
  await wheel('d9').click()
  await told('นวางค์จักร')
  await ui.look('3 มิติ')
  const space = ui.s().locator('.space')
  await space.locator('[data-world=Mars]').press('Enter')
  await space.locator('dt', { hasText: 'สุริยยาตร์' }).waitFor()
  await space.locator('dt', { hasText: 'ลาหิรี' }).waitFor()
  assert.equal(await space.getByRole('button', { name: /^ผัง/ }).count(), 0, 'nothing to divide')
  assert.equal(await wheel('d9').count(), 0)
  assert.equal(await ui.s().locator('[data-card]').count(), 0, 'space tells of its worlds by itself')
  await told('ราศีจักร') // the details tell of the same chart
  await space.waitFor()
  // The wheel that was chosen is still there.
  await ui.look('ย่อ')
  assert.equal(await wheel('d9').getAttribute('aria-pressed'), 'true')
  // From Taksa a wheel opens as a wheel, even when the sky was in space meanwhile.
  await wheel('taksa').click()
  await ui.nav('ดาวจร')
  await ui.look('3 มิติ')
  await ui.nav('ดวงกำเนิด')
  await space.waitFor({ state: 'detached' }) // Taksa is still open
  await wheel('d3').click()
  await told('ตรียางค์จักร')
  assert.equal(await space.count(), 0)
  // The same with the full look, which has no wheels of its own to go back by.
  await wheel('taksa').click()
  await ui.nav('ดาวจร')
  await ui.look('เต็ม')
  await ui.nav('ดวงกำเนิด')
  await wheel('d9').click()
  await told('นวางค์จักร')
  assert.equal(await wheel('d9').getAttribute('aria-pressed'), 'true')
})

step('sky: is there at once, and needs nobody', '?empty', async (ui) => {
  await ui.s().getByText(/ยังไม่ได้เลือกดวง/).waitFor() // the program opens on the birth chart
  await ui.nav('ดาวจร')
  await named(ui, 'ดาวจรอย่างเดียว')
  await ui.s().getByText('พฤหัสบดี 24 ธันวาคม 2569').waitFor()
  await ui.s().getByText('13:17 น. Asia/Bangkok (UTC+07:00)').waitFor()
  await ui.panel().locator('[data-row=Sun]').getByText('ธนู 7°48′').waitFor()
  assert.equal(await ui.panel().locator('[data-row]').count(), 10)
  assert.equal(await ui.panel().getByText(/เรือน/).count(), 0, 'no houses without a lagna')
  assert.deepEqual([await ui.calls('TransitAt'), await ui.calls('Read')], [0, 0])
  await ui.options()
  assert.equal(await ui.page.getByRole('menuitemradio').count(), 3)
  assert.equal(await ui.page.getByRole('menuitem', { name: 'ส่งออก' }).count(), 0, 'nobody to report on')
  await ui.page.keyboard.press('Escape')
  await ui.panel().locator('[data-row=Mars]').click()
  assert.equal(await ui.s().locator('[data-badge=tMars]').getAttribute('aria-pressed'), 'true')
  await ui.s().locator('[data-badge=tVenus]').press('Enter')
  assert.equal(await ui.panel().locator('[data-row].on').getAttribute('data-row'), 'Venus')
  await ui.page.keyboard.press('Escape')
  assert.equal(await ui.panel().locator('[data-row].on').count(), 0)
  await ui.radio('เหตุการณ์')
  await ui.panel().locator('[data-event]').first().getByText('อังคารเริ่มพักรในสิงห์').waitFor()
  await ui.radio('มุม')
  await ui.panel().getByText(/^เลือกดวงที่มุมซ้ายบน/).waitFor()
  assert.ok(await ui.s().locator('[data-badge]:visible').count() > 0, 'the dial stays beside all of it')
})

step('sky: steps, keys, a picked date, and back to now', '', async (ui) => {
  await ui.alone()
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

step('sky: the button, the wheels, the dial and the table tell one time', '', async (ui) => {
  await ui.alone()
  const { page } = ui, s = ui.s()
  const open = () => s.locator('[data-shown]').click()
  const wheel = (name) => s.locator('[popover]:popover-open').getByRole('spinbutton', { name, exact: true })
  /** Everything at rest, compared with the button. */
  const agree = async (what) => {
    await page.waitForTimeout(2500)
    if (!await s.locator('[popover]:popover-open').count()) await open()
    await page.waitForTimeout(700)
    const [, ...date] = (await shownDate(ui)).split(' ')
    const wanted = [...date.slice(0, 3), ...(await text(s.locator('[data-time]'))).slice(0, 5).split(':')]
    const wheels = await s.locator('[popover]:popover-open [role=spinbutton]').evaluateAll((all) => all.map((w) => {
      const middle = (e) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2 }
      const row = [...w.querySelectorAll('span')].sort((a, b) => Math.abs(middle(a) - middle(w)) - Math.abs(middle(b) - middle(w)))[0]
      return [row.textContent, w.getAttribute('aria-valuetext')]
    }))
    assert.deepEqual(wheels, wanted.map((x) => [x, x]), what)
    const dial = await s.locator('[data-badge^=t]').evaluateAll((all) => Object.fromEntries(all.map((b) => [b.dataset.badge.slice(1), b.getAttribute('aria-label').split(' ').slice(-2).join(' ')])))
    const table = await ui.panel().locator('[data-row]').evaluateAll((all) => Object.fromEntries(all.map((r) => [r.dataset.row, r.querySelector('.end').textContent.trim()])))
    assert.deepEqual(table, dial, what)
    return wanted.join(' ')
  }
  await s.locator('[data-step=next]').click()
  await page.waitForTimeout(100)
  await open()
  assert.equal(await agree('opened on the way'), '24 มกราคม 2570 13 17')
  await wheel('วันที่').focus()
  for (const digit of '05') await page.keyboard.press(digit)
  assert.equal(await agree('one wheel turned'), '5 มกราคม 2570 13 17')
  const box = await page.locator('canvas[role=slider]').boundingBox()
  await page.mouse.move(box.x + 60, box.y + 30)
  await page.mouse.wheel(0, 300)
  await agree('the timeline moved under open wheels')
  await page.keyboard.press('Escape')
  await s.locator('[data-play]').click()
  await open()
  await page.waitForTimeout(500)
  await wheel('เดือน').press('ArrowDown')
  await agree('turned while it played')
  await wheel('ปี พ.ศ.').focus()
  for (const digit of '2943') await page.keyboard.press(digit)
  await ui.wheel(s.locator('[popover]:popover-open'), 'เดือน', 12)
  await ui.wheel(s.locator('[popover]:popover-open'), 'วันที่', 31)
  assert.match(await agree('beyond the last day'), /^30 ธันวาคม 2943/)
  await ui.wheel(s.locator('[popover]:popover-open'), 'ปี พ.ศ.', 2570)
  await ui.wheel(s.locator('[popover]:popover-open'), 'วันที่', 31)
  await wheel('เดือน').press('ArrowDown') // January
  await wheel('เดือน').press('ArrowDown')
  await wheel('เดือน').press('ArrowDown')
  assert.match(await agree('February on the way'), /^31 มีนาคม 2570/)
})

step('sky: the hand, the wheel and playing move the time', '', async (ui) => {
  await ui.alone()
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
  await ui.radio('เหตุการณ์')
  await ui.panel().locator('[data-event]').first().click()
  await ui.s().locator('[data-shown]', { hasText: 'ศุกร์ 1 มกราคม 2570' }).waitFor()
  await ui.s().locator('[data-time]', { hasText: '01:06 น.' }).waitFor()
})

step('sky: compared with a person, and alone again', '', async (ui) => {
  await named(ui, 'ตัวอย่าง ก') // the first chart is there from the start
  await ui.nav('ดาวจร')
  await named(ui, 'ตัวอย่าง ก')
  await ui.panel().locator('[data-row=Sun]').getByText('ปุตตะ').waitFor()
  await ui.s().locator('[data-badge]:visible').nth(20).waitFor() // both rings
  await ui.radio('มุม')
  await ui.panel().getByText('มุมถึงดวงกำเนิด').waitFor()
  assert.ok(await ui.panel().locator('[data-aspect]').count() > 3)
  await ui.radio('ดาว')
  await ui.send()
  await ui.page.locator('[data-run]').click()
  await ui.page.getByText('ส่งออกเรียบร้อย').waitFor()
  assert.deepEqual(await ui.page.evaluate(() => [window.exports[0].report, window.exports[0].at]), ['transit', '2026-12-24T06:17:00.000Z'])
  await ui.dialog().getByRole('button', { name: 'ปิด', exact: true }).click()
  await ui.alone()
  await ui.panel().getByText(/เรือน/).first().waitFor({ state: 'detached' })
  assert.equal(await ui.library().locator('[aria-current]').count(), 0)
  await ui.pick('ตัวอย่าง ก') // still open
  await ui.panel().locator('[data-row=Sun]').getByText('ปุตตะ').waitFor()
  assert.equal(await ui.calls('Read'), 1)

  // One who is not in the library can be taken away and brought back too.
  await ui.fresh()
  await ui.fill({ name: 'ไม่ได้บันทึก', year: 2530 })
  await ui.press('ดูอย่างเดียว')
  await ui.dialog().waitFor({ state: 'detached' })
  await ui.alone()
  await named(ui, 'ดาวจรอย่างเดียว')
  await (await ui.shelf()).getByRole('button', { name: 'เทียบกับ ไม่ได้บันทึก' }).click()
  await named(ui, 'ไม่ได้บันทึก')
})

step('sky: the Taksa of the moment', '', async (ui) => {
  const { page } = ui
  await ui.open('ตัวอย่าง ก')
  await ui.nav('ดาวจร')
  const box = ui.panel().locator('[data-taksa]')
  const seat = (body) => text(box.locator(`[data-seat=${body}]`))
  await box.getByText('อายุย่าง 35').waitFor()
  await box.getByText('25 ก.ค. 2569 ถึง 24 ก.ค. 2570').waitFor()
  assert.equal(await box.locator('[data-seat]').count(), 8)
  // Born on a Saturday, in the year of Mercury.
  assert.match(await seat('Mercury'), /ภูมิจร\s*บริวาร\s*ภูมิเดิม\s*กาลกิณี/)
  assert.match(await seat('Mars'), /ภูมิจร\s*กาลกิณี/)
  assert.deepEqual(await unreadable(page), [])

  // A chosen planet stands out; one without a place changes nothing.
  await ui.panel().locator('[data-row=Mars]').click()
  assert.equal(await box.locator('.dim').count(), 7)
  await ui.panel().locator('[data-row=Ketu]').click()
  assert.equal(await box.locator('.dim').count(), 0)

  // It follows the date: a year later the places have moved on, and the natal ones have not.
  await ui.radio('ปี')
  await ui.s().locator('[data-step=next]').click()
  await box.getByText('อายุย่าง 36').waitFor()
  // A centre year, counted from Jupiter: Mercury is the seventh from it and Saturn the eighth.
  assert.match(await seat('Mercury'), /ภูมิจร\s*มนตรี\s*ภูมิเดิม\s*กาลกิณี/)
  assert.match(await seat('Saturn'), /ภูมิจร\s*กาลกิณี\s*ภูมิเดิม\s*บริวาร/)

  // Before the birth there is none, and without a person nothing is said about it.
  await ui.page.locator('[data-shown]').click()
  await ui.wheel(page, 'ปี พ.ศ.', 2530)
  await box.getByText(/อยู่ก่อนวันเกิด/).waitFor()
  assert.equal(await box.locator('[data-seat]').count(), 0)
  await page.keyboard.press('Escape')
  await ui.alone()
  await box.waitFor({ state: 'detached' })
})

step('panel: put away and brought back', '', async (ui) => {
  await named(ui, 'ตัวอย่าง ก')
  await ui.nav('ดาวจร')
  const wide = async () => (await ui.page.locator('main').boundingBox()).width
  const before = await wide()
  await ui.page.keyboard.press('KeyP')
  await ui.panel().waitFor({ state: 'hidden' })
  assert.ok(await wide() > before + 300)
  await ui.nav('ดวงกำเนิด')
  await ui.nav('ดาวจร')
  await ui.panel().waitFor({ state: 'hidden' })
  await ui.button('รายละเอียด').click()
  await ui.panel().waitFor()
  assert.equal(await wide(), before)
})

step('sky: birth zones other than Bangkok', '', async (ui) => {
  await ui.nav('ดาวจร')
  await ui.pick('เอมิลี ทดลอง')
  await ui.s().getByText('06:17 น. Europe/London (UTC+00:00)').waitFor()
  await ui.pick('ปีใหม่ สมมติ') // the same moment, read in another zone
  await ui.s().getByText('01:17 น. America/New_York (UTC−05:00)').waitFor()
  await ui.alone()
  await ui.s().getByText('13:17 น. Asia/Bangkok').waitFor()
})

step('sky: the last request wins', '?jitter', async (ui) => {
  await ui.alone()
  await ui.radio('วัน')
  for (let i = 0; i < 5; i++) await ui.s().locator('[data-step=next]').click()
  await ui.page.waitForTimeout(1500)
  assert.match(await shownDate(ui), /29 ธันวาคม 2569/)
  assert.ok(await ui.panel().locator('[data-row=Sun]').getByText('ธนู').isVisible())
})

step('sky: errors are told, with a retry', '?empty&fail=SkyAt,SkyEvents', async (ui) => {
  await ui.nav('ดาวจร')
  for (const tab of ['ดาว', 'เหตุการณ์']) {
    await ui.radio(tab)
    await ui.panel().getByRole('alert').waitFor()
  }
  await ui.page.evaluate(() => window.mockFailing.splice(0))
  for (const tab of ['เหตุการณ์', 'ดาว']) {
    await ui.radio(tab)
    await ui.panel().getByRole('button', { name: 'ลองอีกครั้ง' }).click()
    await ui.panel().getByRole('alert').waitFor({ state: 'detached' })
    await ui.panel().locator('.item').first().waitFor()
  }
})

step('sheet: a new chart without typing a place', '?empty', async (ui) => {
  await ui.nav('ดวงกำเนิด')
  await ui.s().getByText(/ยังไม่ได้เลือกดวง/).waitFor()
  await ui.s().locator('.message').getByRole('button', { name: 'ดวงใหม่' }).click()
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
  await (await ui.shelf()).getByText('บันทึกไว้ 1 ดวง').waitFor()
  assert.equal(await ui.calls('SavePerson'), 1)
  await ui.page.locator('.notice.shown').waitFor({ state: 'detached' })
})

step('sheet: the mouse turns the wheels, the map picks the place', '', async (ui) => {
  await ui.fresh()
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
  const map = await d.locator('canvas.over').boundingBox()
  await ui.page.waitForTimeout(300)
  const free = await d.locator('.room').boundingBox() // the part of the map that no card covers
  assert.ok(map.width > free.width, 'the map goes on behind the cards')
  assert.equal(await d.locator('canvas').first().evaluate((c) => c.getContext('webgl')?.isContextLost()), false, 'the graphics card draws the points')
  await ui.page.mouse.move(free.x + free.width * 0.75, free.y + free.height * 0.3) // the north-east
  const named = await d.locator('.tip span').innerText()
  await ui.page.mouse.down()
  await ui.page.mouse.up()
  await ui.page.waitForTimeout(200)
  const place = await d.getByRole('listbox', { name: 'จังหวัด' }).locator('[aria-selected=true]').innerText()
  assert.notEqual(place, 'กรุงเทพมหานคร')
  assert.equal(place, named, 'what the mouse showed is what it picks')
  assert.match(await text(d.locator('.live')), new RegExp(place))

  await ui.page.waitForTimeout(900)
  const middle = [free.x + free.width / 2, free.y + free.height / 2]
  await ui.page.mouse.move(...middle)
  await ui.page.mouse.down()
  await ui.page.mouse.move(middle[0] + 60, middle[1] + 40, { steps: 4 })
  await ui.page.mouse.up()
  assert.equal(await d.getByRole('listbox', { name: 'จังหวัด' }).locator('[aria-selected=true]').innerText(), place, 'dragging picks nothing')
  await d.getByRole('button', { name: 'ดูทั้งประเทศ' }).click()
  await d.getByRole('button', { name: 'ดูทั้งประเทศ' }).waitFor({ state: 'detached' })
  await ui.page.mouse.move(...middle)
  await ui.page.mouse.wheel(0, -300)
  await d.getByRole('button', { name: 'ดูทั้งประเทศ' }).waitFor() // the mouse wheel goes nearer
})

step('sheet: searching, the internet, and coordinates by hand', '', async (ui) => {
  await ui.fresh()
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
  const start = async () => { await ui.fresh(); await ui.dialog().waitFor() }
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
  const s = ui.s()
  const card = s.locator('[data-card]')
  assert.equal(await ui.panel().count(), 0, 'the chart stands alone')
  await s.locator('[data-badge=nMars]').click()
  assert.equal(await card.getAttribute('data-card'), 'Mars')
  await card.getByText('ราศีพฤษภเป็นราชาโชคของอังคาร').waitFor()
  await card.getByText('อยู่เรือนที่ 10 (เรือนเกณฑ์คือ 1 4 7 10)').waitFor()
  await s.locator('.dial text[data-body=Venus]').click() // the numeral inside the wheel
  assert.equal(await s.locator('[data-badge][aria-pressed=true]:visible').getAttribute('data-badge'), 'nVenus')
  await card.getByText('12 × 11 = 132 หารด้วย 7 เหลือเศษ 6').waitFor()
  await s.locator('[data-badge=nVenus]').press('Enter')
  await card.waitFor({ state: 'detached' })
  // The lagna leads to its lord and to who stands with it.
  await s.locator('[data-badge=nLagna]').click()
  await card.getByText('ตนุลัคน์สถิตวินาศ').waitFor()
  await card.getByRole('button', { name: 'พฤหัสบดี' }).waitFor()
  await card.getByRole('button', { name: 'อาทิตย์' }).click()
  assert.equal(await card.getAttribute('data-card'), 'Sun')
  // It closes by Esc, by its button and by a click elsewhere.
  await ui.page.keyboard.press('Escape')
  await card.waitFor({ state: 'detached' })
  await s.locator('[data-badge=nSun]').click()
  await card.getByRole('button', { name: 'ปิด' }).click()
  await card.waitFor({ state: 'detached' })
  await s.locator('[data-badge=nSun]').click()
  await ui.page.mouse.click(700, 100)
  await card.waitFor({ state: 'detached' })

  // Wherever the body is, its card is inside the window and not over it.
  for (const [width, height] of [[1280, 820], [960, 640], [1920, 1080]]) {
    await ui.page.setViewportSize({ width, height })
    await ui.page.waitForTimeout(900)
    for (const body of ['Lagna', 'Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu', 'Uranus']) {
      const badge = s.locator(`[data-badge=n${body}]`)
      await badge.press('Enter')
      await ui.page.waitForTimeout(350)
      const [c, b] = [await card.boundingBox(), await badge.locator('.back').boundingBox()]
      assert.ok(c.x >= 0 && c.y >= 0 && c.x + c.width <= width && c.y + c.height <= height, `${body} at ${width}: the card is cut`)
      assert.ok(c.x >= b.x + b.width || c.x + c.width <= b.x || c.y >= b.y + b.height || c.y + c.height <= b.y, `${body} at ${width}: the card covers it`)
      await ui.page.keyboard.press('Escape')
    }
  }
  await ui.page.setViewportSize({ width: 1280, height: 820 })

  assert.deepEqual(await s.locator('[data-division]').evaluateAll((all) => all.map((x) => x.dataset.division)), ['d1', 'd3', 'd9', 'taksa'], 'in the order of the tradition')
  // The card follows the wheel, down to the degrees on the dial.
  await s.locator('[data-badge=nSun]').press('Enter')
  const inD1 = await text(card)
  for (const d of ['d3', 'd9']) {
    await s.locator(`[data-division=${d}]`).click()
    assert.notEqual(await text(card), inD1)
  }
  await s.locator('[data-division=d1]').click()
  assert.equal(await text(card), inD1)
  // The three small wheels show three different divisions.
  const wheels = await s.locator('.thumbs svg[role=img]').evaluateAll((all) => all.map((x) => x.getAttribute('aria-label').split(': ')[1]))
  assert.equal(new Set(wheels).size, 3)
  // The full look is of the chart itself and offers no other; the chosen wheel comes back with the small one.
  await s.locator('[data-division=d9]').click()
  await ui.look('เต็ม')
  await s.locator('[data-division]').first().waitFor({ state: 'detached' })
  await s.locator('[data-badge=nSun]').press('Enter')
  assert.equal(await text(card), inD1)
  await ui.look('ย่อ')
  assert.equal(await s.locator('[data-division=d9]').getAttribute('aria-pressed'), 'true')
  await s.locator('[data-division=d1]').click()

  // Everything at once, on a page of its own.
  await s.locator('[data-badge=nSun]').press('Enter')
  await card.getByRole('button', { name: 'รายละเอียดทั้งหมด' }).click()
  const page = ui.detail()
  const table = () => text(page.locator('table'))
  assert.equal(await page.locator('[data-row]').count(), 14, 'with Neptune, Pluto and the tenth lagna')
  await page.getByText('ตนุเศษคือศุกร์').waitFor()
  for (const tab of ['ดาว', 'เรือน']) {
    await ui.radio(tab)
    const d1 = await table()
    await ui.radio('นวางค์จักร')
    assert.notEqual(await table(), d1)
    assert.equal(await page.getByText('ตนุเศษคือ').count(), 0)
    await ui.radio('ราศีจักร')
    assert.equal(await table(), d1)
  }
  await ui.radio('มุม')
  const list = () => page.locator('[data-aspect]').evaluateAll((all) => all.map((x) => x.dataset.aspect).join())
  const before = await list()
  await ui.radio('นวางค์จักร')
  assert.notEqual(await list(), before)
  await ui.radio('โยค')
  // The first one is chosen; another one moves the wheel and the reasons.
  const why = page.locator('[data-why]')
  const lit = () => page.locator('[data-cell].here').evaluateAll((all) => all.map((x) => x.dataset.cell).join())
  assert.ok(await page.locator('[data-yoga]').count() > 3)
  assert.equal(await page.locator('[data-yoga][aria-pressed=true]').count(), 1)
  const first = [await why.innerText(), await lit()]
  await page.locator('[data-yoga]').last().click()
  assert.equal(await page.locator('[data-yoga]').last().getAttribute('aria-pressed'), 'true')
  assert.equal(await page.locator('[data-yoga][aria-pressed=true]').count(), 1)
  assert.notEqual(await why.innerText(), first[0])
  assert.ok(await why.locator('li').count() > 0 && await lit())
  const names = await page.locator('.yoga h4').allInnerTexts()
  assert.equal(new Set(names).size, names.length, 'a yoga is named once')
  await ui.radio('ทศา')
  const period = page.locator('.period').nth(1)
  await period.click()
  assert.equal(await period.getAttribute('aria-expanded'), 'true')
  assert.equal(await page.locator('.fold.open dt').count(), 9)
  // There and back; the tab and the wheel are kept.
  await ui.button('กลับไปที่ผัง').click()
  await page.waitFor({ state: 'detached' })
  assert.equal(await s.locator('[data-division=d9]').getAttribute('aria-pressed'), 'true')
  await ui.page.keyboard.press('KeyP')
  await page.locator('.period').first().waitFor()
  await ui.pick('ตัวอย่าง ข') // another person, on the same page
  await ui.s().getByRole('heading', { level: 1, name: 'ตัวอย่าง ข' }).waitFor()
  await page.locator('.period').first().waitFor()
  await ui.page.keyboard.press('Escape')
  await page.waitFor({ state: 'detached' })
  await ui.button('รายละเอียด').click()
  await ui.nav('ดวงกำเนิด') // the menu leads to the chart
  await page.waitFor({ state: 'detached' })
})

step('natal: the first chart opens by itself, and a double click saves once', '', async (ui) => {
  await ui.nav('ดวงกำเนิด')
  await ui.s().getByRole('heading', { level: 1, name: 'ตัวอย่าง ก' }).waitFor()
  await ui.open('ตัวอย่าง ข')
  await ui.change({ hour: 7 }, 'ดูอย่างเดียว')
  await ui.s().getByText('เวลา 07:45 น.').waitFor()
  await ui.leaf('taksa')
  await ui.leaf('d1')
  await ui.s().getByText('เวลา 07:45 น.').waitFor()
  await ui.button('บันทึกการแก้ไข').dblclick()
  await saved(ui)
  assert.equal(await ui.calls('SavePerson'), 1)
  await (await ui.shelf()).getByText('บันทึกไว้ 7 ดวง').waitFor()
})

const side = (ui, i) => ui.s().locator(`[data-side="${i}"]`)
const choose = (ui, i, person) => ui.pick(person, i)
const pickTwo = async (ui) => {
  await ui.nav('สมพงษ์')
  await choose(ui, 0, /ตัวอย่าง ก/)
  await choose(ui, 1, /ตัวอย่าง ข/)
  await ui.panel().locator('.rule').first().waitFor()
}

step('compare: saved and typed people, swap', '', async (ui) => {
  await ui.nav('สมพงษ์')
  await choose(ui, 0, /ตัวอย่าง ก/)
  await (await ui.shelf(1)).getByRole('button', { name: 'กรอกเอง' }).click()
  await ui.fill({ name: 'คู่ทดสอบ', year: 2538, month: 11, day: 8, hour: 19, minute: 45 })
  await ui.press('ใช้ข้อมูลนี้')
  await ui.panel().locator('.rule').first().waitFor()
  assert.equal(await ui.panel().locator('.rule').count(), 5)
  assert.equal(await ui.s().locator('.rules li').count(), 4, 'the stage has those of the wheel on screen')
  assert.equal(await ui.s().locator('.rules .met').count(), await ui.panel().locator('.rule:not([data-rule=moonNavamsa])[data-met=true]').count())
  await ui.button('สลับฝ่าย').click()
  await side(ui, 0).getByText('คู่ทดสอบ').waitFor()
  await ui.radio('มุม')
  assert.ok(await ui.panel().locator('[data-aspect]').count() > 3)
  assert.equal(await ui.calls('SavePerson'), 0)
  await ui.pick('ดาวรวมกลุ่ม') // from the library, on the first side
  await side(ui, 0).getByText('ดาวรวมกลุ่ม').waitFor()
})

const wheel = (ui, i) => side(ui, i).locator('svg[role=img]').getAttribute('aria-label')

step('compare: one person already has a wheel', '', async (ui) => {
  await ui.nav('สมพงษ์')
  await choose(ui, 0, /ตัวอย่าง ก/)
  await side(ui, 0).locator('.wheel:not(.vacant, .busy)').waitFor()
  assert.match(await wheel(ui, 0), /^ราศีจักร ตัวอย่าง ก: ลัคนา /)
  assert.match(await wheel(ui, 1), /: $/)
  assert.equal(await ui.calls('Compare'), 0)
  const alone = (await wheel(ui, 0)).split(': ')[1]
  await ui.button('สลับฝ่าย').click()
  await side(ui, 1).locator('.wheel:not(.vacant, .busy)').waitFor()
  assert.equal((await wheel(ui, 1)).split(': ')[1], alone)
  assert.match(await wheel(ui, 0), /: $/)
  await choose(ui, 0, /ตัวอย่าง ข/)
  await ui.panel().locator('.rule').first().waitFor()
  assert.equal((await wheel(ui, 1)).split(': ')[1], alone, 'the comparison has the same chart')
})

step('compare: one person who cannot be read', '', async (ui) => {
  await ui.nav('สมพงษ์')
  await ui.page.evaluate(() => window.mockFailing.push('Read'))
  await choose(ui, 0, /ตัวอย่าง ก/)
  await ui.s().getByRole('alert').waitFor()
  await ui.page.evaluate(() => window.mockFailing.splice(0))
  await ui.button('ลองอีกครั้ง').click()
  await side(ui, 0).locator('.wheel:not(.vacant, .busy)').waitFor()
  assert.equal(await ui.s().getByRole('alert').count(), 0)
})

step('compare: three wheels of both people', '', async (ui) => {
  await pickTwo(ui)
  const rules = await ui.panel().locator('.rule').allInnerTexts()
  const onStage = []
  const seen = [new Set(), new Set()]
  for (const name of ['ราศีจักร', 'นวางค์จักร', 'ตรียางค์จักร']) {
    await ui.s().getByRole('radio', { name, exact: true }).check() // not forced: the library may still be closing over it
    for (const i of [0, 1]) {
      const [head, bodies] = (await wheel(ui, i)).split(': ')
      assert.ok(head.startsWith(`${name} `), head)
      seen[i].add(bodies)
    }
    onStage.push(await ui.s().locator('.rules').innerText())
  }
  assert.deepEqual(seen.map((s) => s.size), [3, 3], 'every wheel is another one')
  assert.equal(await ui.calls('Compare'), 1, 'another wheel needs no new answer')
  assert.deepEqual(await ui.panel().locator('.rule').allInnerTexts(), rules)
  assert.match(onStage[0], /ลัคนาสมพงศ์[^]*จันทร์สมพงศ์/)
  assert.match(onStage[2], /ยังไม่พบเกณฑ์/)
  assert.match(onStage[1], /จันทร์ร่วมนวางค์/)
})

step('compare: follows edited and deleted people', '', async (ui) => {
  await pickTwo(ui)
  await ui.open('ตัวอย่าง ก')
  await ui.change({ name: 'ตัวอย่าง ก แก้', hour: 23, year: 2540 })
  await saved(ui)
  await ui.nav('สมพงษ์')
  await side(ui, 0).getByText('ตัวอย่าง ก แก้').waitFor()
  await side(ui, 0).getByText('25 กรกฎาคม 2540 เวลา 23:20 น.').waitFor()
  assert.equal(await ui.calls('Compare'), 2)
  await ui.send()
  await ui.page.locator('[data-run]').click()
  await ui.page.getByText('ส่งออกเรียบร้อย').waitFor()
  assert.equal(await ui.page.evaluate(() => `${window.exports[0].a.year} ${window.exports[0].a.hour}`), '1997 23')
  await ui.dialog().getByRole('button', { name: 'ปิด', exact: true }).click()

  await (await ui.shelf()).getByRole('button', { name: 'ลบ ตัวอย่าง ข' }).click({ force: true })
  await ui.dialog().getByRole('button', { name: 'ลบดวง' }).click()
  await (await ui.shelf()).getByText('บันทึกไว้ 6 ดวง').waitFor()
  await side(ui, 1).getByText('ตัวอย่าง ข ถูกลบออกจากคลังแล้ว เลือกคนใหม่').waitFor()
  assert.equal(await ui.panel().locator('.rule').count(), 0)
  assert.ok(await ui.button('ส่งออก').isDisabled())
  await choose(ui, 1, /ปีใหม่/)
  await ui.panel().locator('.rule').first().waitFor()
  assert.equal(await side(ui, 1).getByText('ถูกลบออกจากคลังแล้ว').count(), 0)
})

step('compare: a failure leaves no old pair', '', async (ui) => {
  await pickTwo(ui)
  await ui.page.evaluate(() => window.mockFailing.push('Compare'))
  await ui.button('สลับฝ่าย').click()
  await ui.s().getByRole('alert').waitFor()
  assert.equal(await ui.panel().locator('.rule').count(), 0)
  assert.ok(await ui.button('ส่งออก').isDisabled())
  await ui.button('ลองอีกครั้ง').click()
  await ui.s().getByRole('alert').waitFor()
  assert.equal(await ui.calls('Compare'), 3)
})

const searching = async (ui) => { await ui.nav('ดาวจร'); await ui.radio('ค้นหา') }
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
  await dialog.getByRole('radio', { name: 'ICS' }).check({ force: true })
  await dialog.locator('[data-run]').click()
  await dialog.getByText('ส่งออกเรียบร้อย').waitFor()
  const [sent] = await ui.page.evaluate(() => window.exports)
  assert.equal(sent.format, 'ics')
  assert.ok(sent.scan.events.length > 0)
  await dialog.getByRole('button', { name: 'ปิด', exact: true }).click()
  await ui.panel().getByRole('button', { name: /^ดูบนจักร/ }).first().click()
  await ui.s().locator('[data-badge]:visible').first().waitFor() // the dial is beside the results
  await ui.s().getByText('01:06 น.').waitFor()
  await ui.radio('เหตุการณ์')
  await ui.radio('ค้นหา')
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
  await ui.alone()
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
  await ui.leaf('taksa')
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

  const place = ui.panel().locator('[data-row=กาลกิณี]')
  assert.equal(await ui.panel().locator('.fold.open').count(), 0, 'one line for each place')
  await place.click()
  await ui.panel().getByText('อุปสรรค ศัตรู ความเสื่อมเสีย และสิ่งที่ควรเลี่ยง').waitFor()
  assert.match(await text(ui.panel().locator('.fold.open .letters')), /ณ/)
  await place.click()
  assert.equal(await ui.panel().locator('.fold.open').count(), 0)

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
  await ui.leaf('taksa')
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
  await (await ui.shelf()).getByText('บันทึกไว้ 8 ดวง').waitFor()
  await ui.nav('ดาวจร')
  assert.equal(await found(ui).count(), 1, 'the results are still there')
  await ui.panel().getByRole('button', { name: 'ส่งออก' }).click()
  await ui.page.locator('[data-run]').click()
  await ui.page.getByText('ส่งออกเรียบร้อย').waitFor()
  assert.deepEqual(await ui.page.evaluate(() => [window.exports[0].a.name, window.exports[0].scan.natal.birth.name]), ['ตัวอย่าง ก แก้', 'ตัวอย่าง ก แก้'], 'under the new name')
  await ui.dialog().getByRole('button', { name: 'ปิด', exact: true }).click()
  await ui.leaf('taksa')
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
  await ui.leaf('taksa')
  await ui.radio('ตรวจชื่อ')
  await ui.panel().locator('[data-field=check-name]').fill('ชื่อที่คิดไว้')
  await ui.pick('ตัวอย่าง ก')
  await ui.s().getByRole('heading', { level: 1, name: 'ตัวอย่าง ก' }).waitFor()
  assert.equal(await ui.panel().locator('[data-field=check-name]').inputValue(), 'ตัวอย่าง ก')
})

step('library: search, delete, import', '', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  const l = await ui.shelf()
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

for (const [width, height] of [[1280, 820], [960, 640]]) step(`library: hidden until asked for, ${width} wide`, '', async (ui) => {
  await ui.page.setViewportSize({ width, height })
  const opener = ui.page.locator('#open-library')
  await ui.library().waitFor({ state: 'hidden' })
  await opener.click()
  await ui.pick('ตัวอย่าง ข')
  await named(ui, 'ตัวอย่าง ข')
  await ui.library().waitFor({ state: 'hidden' })
  await opener.click()
  await ui.library().waitFor()
  await ui.page.mouse.click(600, 300)
  await ui.library().waitFor({ state: 'hidden' })
  // The search field has the focus at once. Esc empties it, then closes, and gives the focus back.
  await opener.click()
  await ui.page.keyboard.type('สงขลา')
  await ui.library().getByText('พบ 1 ดวง').waitFor()
  await ui.page.keyboard.press('Escape')
  await ui.library().getByText('บันทึกไว้ 7 ดวง').waitFor()
  await ui.page.keyboard.press('Escape')
  await ui.library().waitFor({ state: 'hidden' })
  assert.equal(await ui.page.evaluate(() => document.activeElement.id), 'open-library')
})

step('errors: shown as they are, with a retry', '?fail=Read,CheckName', async (ui) => {
  await ui.s().getByRole('alert').getByText('ทำงานไม่สำเร็จ').waitFor() // the first chart opens by itself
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
  await ui.leaf('taksa')
  await ui.radio('ตรวจชื่อ')
  await ui.panel().getByRole('alert').waitFor()
})

step('errors: start failure', '?fail=Names', async (ui) => {
  await ui.page.getByRole('alert').getByText('ทำงานไม่สำเร็จ').waitFor()
  await ui.page.evaluate(() => window.mockFailing.shift())
  await ui.page.getByRole('button', { name: 'ลองอีกครั้ง' }).click()
  await named(ui, 'ตัวอย่าง ก')
})

step('natal: a save error belongs to one chart', '?fail=SavePerson', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await ui.change({ hour: 9 })
  await ui.s().getByRole('alert').getByText('ทำงานไม่สำเร็จ').waitFor()
  await ui.open('ตัวอย่าง ข')
  assert.equal(await ui.s().getByRole('alert').count(), 0)
})

step('natal: a save that ends after the next person was opened', '?late=SavePerson:2000', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await ui.change({ hour: 9 }, 'ดูอย่างเดียว')
  await ui.button('บันทึกการแก้ไข').click()
  await ui.open('ตัวอย่าง ข')
  await ui.page.locator('.notice.shown').getByText('บันทึก ตัวอย่าง ก แล้ว').waitFor()
  await saved(ui)
  await ui.change({ hour: 10 }, 'ดูอย่างเดียว')
  await ui.button('บันทึกการแก้ไข').click()
  await saved(ui)
  await (await ui.shelf()).getByText('บันทึกไว้ 7 ดวง').waitFor()
  await ui.s().getByText('เวลา 10:45 น.').waitFor()
  await ui.open('ตัวอย่าง ก')
  await ui.s().getByText('เวลา 09:20 น.').waitFor()
})

step('natal: a save that fails after the next person was opened is still told', '?late=SavePerson:2000&fail=SavePerson', async (ui) => {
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
  await (await ui.shelf()).getByText('บันทึกไว้ 7 ดวง').waitFor()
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
  await ui.nav('ดาวจร')
  await ui.panel().locator('[data-row=Sun]').getByText('ธนู').waitFor() // the sky does not need it
  await ui.shelf() // a click beside the library closed it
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
  await ui.send()
  await ui.page.locator('[data-run]').click()
  await ui.page.getByText('ส่งออกเรียบร้อย').waitFor()
  await ui.page.keyboard.press('Escape')
  await (await ui.shelf()).getByRole('button', { name: 'เก็บไฟล์เดิมและเริ่มคลังใหม่' }).click()
  await ui.dialog().getByRole('button', { name: 'เริ่มคลังใหม่' }).click()
  await l.getByText(/charts-damaged-/).waitFor()
  await ui.page.keyboard.press('Escape')
  await ui.button('บันทึก').click() // a new person of the new library
  await saved(ui)
  await (await ui.shelf()).getByText('บันทึกไว้ 1 ดวง').waitFor()
  await ui.nav('สมพงษ์') // chosen people stay, but have no place in the new library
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
    await ui.page.keyboard.press('Escape') // the library lies over the button
    await ui.button('บันทึกการแก้ไข').click()
    await saved(ui)
    assert.equal(await ui.page.getByRole('alert').count(), 0)
    assert.equal(await ui.calls('ResetLibrary'), 0)
  })
}

step('keys: the menu and a new chart, also on a Thai keyboard', '', async (ui) => {
  const press = (code, key) => ui.page.evaluate(([code, key]) => document.body.dispatchEvent(new KeyboardEvent('keydown', { code, key, bubbles: true, cancelable: true })), [code, key])
  await named(ui, 'ตัวอย่าง ก')
  await press('Digit3', '-')
  await ui.s().locator('.duo').waitFor()
  await press('Digit2', '/')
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
  await ui.alone()
  await ui.radio('ปี')
  await ui.s().locator('[data-step=next]').click()
  await ui.page.waitForTimeout(80)
  assert.match(await shownDate(ui), /24 ธันวาคม 2570/)
}, { reducedMotion: 'reduce' })

step('export: options, double click, open', '', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await ui.send()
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
  await ui.send()
  assert.ok(!(await dialog.getByRole('checkbox', { name: 'โยค' }).isChecked()), 'choices are remembered')
  for (const box of await dialog.locator('fieldset').filter({ hasText: 'ส่วนที่ต้องการ' }).getByRole('checkbox').all()) await box.uncheck()
  assert.ok(await dialog.locator('[data-run]').isDisabled(), 'an empty report cannot be sent')
})

step('export: the preview follows the choices', '', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await ui.send()
  const dialog = ui.dialog(), area = dialog.locator('[data-sheets]'), page = dialog.frameLocator('iframe')
  await area.waitFor()
  const count = async () => Number(await area.getAttribute('data-sheets'))
  const all = await count()
  assert.ok(all > 8, `${all} sheets`)
  // The first sheet is all in view, with the three wheels and the Taksa on it.
  const [sheet, box] = [await dialog.locator('.sheet').first().boundingBox(), await area.boundingBox()]
  assert.ok(sheet.y >= box.y && sheet.y + sheet.height <= box.y + box.height, 'a whole sheet')
  for (const name of ['ราศีจักร', 'ตรียางค์จักร', 'นวางค์จักร', 'ทักษา']) {
    const at = await page.locator(`.cover svg[aria-label="${name}"]`).boundingBox()
    assert.ok(at.y > sheet.y && at.y + at.height < sheet.y + sheet.height, `${name} is on the first sheet`)
  }
  // Every page that a table runs over has its head again, at the top.
  assert.ok(await page.locator('tr.again').count() > 0)
  await dialog.getByRole('button', { name: 'หน้าถัดไป' }).click()
  await dialog.locator('[data-page] b', { hasText: '2' }).waitFor()

  await dialog.getByRole('checkbox', { name: 'มหาทศา' }).uncheck()
  await page.locator('[data-part=dasha]').waitFor({ state: 'detached' })
  assert.ok(await count() < all, 'fewer sheets')
  await dialog.getByRole('checkbox', { name: 'มหาทศา' }).check()
  await page.locator('[data-part=dasha] h2').waitFor()
  await ui.page.waitForFunction(() => document.querySelector('[data-sheets]').scrollTop > 2000) // it goes there
  assert.equal(await count(), all)

  await dialog.getByRole('radio', { name: 'Markdown' }).check({ force: true })
  await dialog.locator('pre', { hasText: '# ตัวอย่าง ก' }).waitFor()
  await dialog.getByRole('radio', { name: 'PDF' }).check({ force: true })
  await area.waitFor()
  await ui.page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'detached' })
})

step('errors: a preview that fails does not stop the export', '?fail=ExportPreview', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await ui.send()
  await ui.dialog().getByRole('alert').getByText('ทำงานไม่สำเร็จ').waitFor()
  await ui.dialog().locator('[data-run]').click()
  await ui.dialog().getByText('ส่งออกเรียบร้อย').waitFor()
})

step('export: cancelled in the save window', '?export=cancel', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await ui.send()
  await ui.page.locator('[data-run]').click()
  await ui.page.getByText(/ยังไม่ได้ส่งออก/).waitFor()
  assert.equal(await ui.page.getByRole('dialog').getByRole('alert').count(), 0)
})

step('export: stopped while it works', '?export=long', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await ui.send()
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
  await ui.send()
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
  await ui.send()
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
  assert.equal(await ui.page.evaluate(() => document.activeElement.innerText.trim()), 'ตัวเลือก', 'the focus is back on the button')
  await ui.send()
  assert.equal(await dialog.getByText('ส่งออกเรียบร้อย').count(), 0, 'the old result is not shown again')
})

step('export: Esc after stopping, and without closedby', '?export=long', async (ui) => {
  await ui.open('ตัวอย่าง ก')
  await ui.send()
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
      for (const width of [720, 780, 960, 1280, 2560]) {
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
    await ui.s().locator('[data-badge=nLagna]').press('Enter')
    await check('ลัคนา')
    await ui.button('รายละเอียด').click()
    for (const tab of ['ดาว', 'เรือน', 'มุม', 'โยค', 'ทศา']) { await ui.radio(tab); await check(tab) }
    await ui.shelf()
    await check('คลังดวง')
    await ui.page.keyboard.press('Escape')
    await ui.nav('สมพงษ์')
    await choose(ui, 1, /ปิ่น/)
    await ui.panel().locator('.rule').first().waitFor()
    await check('สมพงษ์')
    await ui.leaf('taksa')
    await ui.button('อายุปัจจุบัน').click()
    for (const tab of ['ภูมิ', 'เสวยอายุ', 'ตรวจชื่อ']) { await ui.radio(tab); await check(tab) }
    await searching(ui)
    await start(ui).click()
    await found(ui).waitFor()
    await check('ค้นหา')
    for (const tab of ['เหตุการณ์', 'มุม', 'ดาว']) { await ui.radio(tab); await check(`ดาวจร ${tab}`) }
    await ui.look('เต็ม')
    await check('เต็ม')
    await ui.options()
    await check('ตัวเลือก')
    await ui.page.keyboard.press('Escape')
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

// The first page waits for Vite to read every file.
const first = await browser.newPage()
await first.goto(base)
await first.close()
// A few at a time; no step knows of another.
await Promise.all(Array.from({ length: 8 }, async () => { for (let next; (next = steps.shift());) await next() }))
await browser.close()
await server.close()
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
