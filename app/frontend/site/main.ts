// The page of Astro. The sky behind it is the three-dimensional sky of the program;
// each part of the page asks for another view of it, and the camera flies there.
import { still } from '../src/lib/motion'
import { spotOf } from '../src/lib/path'
import type { Almanac } from '../src/lib/space/pace'
import { heavens, isReal } from '../src/lib/space/astro'
import { Space, signColour, type Scene, type View } from '../src/lib/space/space'
import { MONTHS } from '../src/lib/time'
import { PLANETS, type Body } from '../src/lib/types'
import { almanac, positions } from './suriyayat'
import { wheel } from './wheel'

const $ = <T extends Element = HTMLElement>(id: string) => document.getElementById(id) as unknown as T
const SIGNS = ['เมษ', 'พฤษภ', 'เมถุน', 'กรกฎ', 'สิงห์', 'กันย์', 'ตุลย์', 'พิจิก', 'ธนู', 'มังกร', 'กุมภ์', 'มีน']
const NAMES: Record<string, string> = { Sun: 'อาทิตย์', Moon: 'จันทร์', Mars: 'อังคาร', Mercury: 'พุธ', Jupiter: 'พฤหัสบดี', Venus: 'ศุกร์', Saturn: 'เสาร์', Rahu: 'ราหู', Ketu: 'เกตุ', Uranus: 'มฤตยู' }
const NUMERALS: Record<string, string> = { Sun: '๑', Moon: '๒', Mars: '๓', Mercury: '๔', Jupiter: '๕', Venus: '๖', Saturn: '๗', Rahu: '๘', Ketu: '๙', Uranus: '๐' }
/** The colours of the bodies in space.ts. */
const INK: Record<string, string> = { Sun: '#ffc75c', Moon: '#dbe0f0', Mars: '#ff7547', Mercury: '#ccb89e', Jupiter: '#fac78f', Venus: '#ffe6a8', Saturn: '#f2d18c', Rahu: '#ada3d6', Ketu: '#94b3cc', Uranus: '#94e6f0' }
const DAY = 86_400_000, THAI = 7 * 3_600_000

/** Thai time, whatever the clock of the computer says. */
const dateOf = (ms: number) => { const d = new Date(ms + THAI); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear() + 543}` }
const timeOf = (ms: number) => new Date(ms + THAI).toISOString().slice(11, 16)
const placeOf = (lon: number) => {
  const minutes = Math.floor((((lon % 360) + 360) % 360) * 60 + 1e-6)
  return `${SIGNS[Math.floor(minutes / 1800)]} ${Math.floor((minutes % 1800) / 60)}°${String(minutes % 60).padStart(2, '0')}′`
}
/** Where the bodies are: by Suriyayat, or truly. Thai Ketu exists in Suriyayat alone. */
function longitudes(ms: number, real: boolean): number[] {
  const chart = positions(ms)
  if (!real) return chart
  const sky = heavens(ms)
  return PLANETS.map((b, i) => (isReal(b) ? sky[b].lon : chart[i]))
}

/* The sky -------------------------------------------------------------------- */

type Name = 'hero' | 'orbits' | 'point' | 'birth' | 'why' | 'end'
/** shift: 0 puts the middle of the sky right of the words, 0.5 in the middle. lift and rise: how far up it goes, in hundredths of the height, on a wide window and on a phone. tilt: up or down by degrees. turn: degrees a second; beside a planet it sways, or the light would go behind it. */
const SCENES: Record<Name, { view: View; look?: Body; zoom?: number; shift: number; lift?: number; rise: number; turn?: number; tilt?: number }> = {
  hero: { view: 'near', look: 'Saturn', zoom: 0.86, shift: 0, rise: 17, turn: 1.1 },
  orbits: { view: 'side', zoom: 1.12, shift: 0, rise: 20, turn: 0.8 },
  point: { view: 'home', zoom: 1.12, shift: 0, rise: 22 },
  birth: { view: 'home', zoom: 1.32, shift: 0, lift: 18, rise: 24, tilt: -4 },
  why: { view: 'earth', look: 'Jupiter', shift: 0.5, rise: 0, turn: 0.35, tilt: -13 },
  end: { view: 'near', look: 'Moon', zoom: 1.25, shift: 0, rise: 18, turn: 0.9 },
}
const stage = $('stage'), sky = $('sky')
let scene: Name = 'hero'
let picked: Body | null = null
let real = false
let birth = Date.UTC(1992, 6, 25, 1, 20) // the made-up person of the pictures
let run = Date.now(), running = !still()
let awake = true

const marks = new Map<Body, HTMLElement>()
for (const b of PLANETS) {
  const node = document.createElement('button')
  node.type = 'button'
  node.tabIndex = -1 // the list and the chart do the same for the keyboard
  node.innerHTML = `<b>${NUMERALS[b]}</b><span>${NAMES[b]}</span>`
  node.addEventListener('click', () => choose(b))
  $('marks').append(node)
  marks.set(b, node)
}
const signs = SIGNS.map((name, i) => {
  const node = document.createElement('span')
  node.textContent = name
  node.style.color = signColour(i)
  $('signs').append(node)
  return node
})

const space = new Space($<HTMLCanvasElement>('canvas'), () => {})
if (!space.works) stage.classList.add('none')
const label = () => space.labels(marks, signs, null)
label()

const momentOf = (name: Name) => (name === 'birth' ? birth : name === 'orbits' ? run : Date.now())
function show(look: Body | null = null) {
  if (!awake) return
  const ms = momentOf(scene), chart = scene === 'birth' && !real
  const where = positions(ms)
  const next: Scene = {
    ms, real: !chart, almanac: almanac as unknown as Almanac, lagna: null, view: SCENES[scene].view, chart: scene === 'birth' ? String(birth) : 'now',
    selected: look ?? picked, spots: PLANETS.map((b, i) => spotOf(b, where[i])),
  }
  space.show(next)
}
let entered = 0
function enter(name: Name) {
  entered = performance.now()
  scene = name
  picked = null
  const s = SCENES[name]
  document.body.dataset.now = name
  sky.style.setProperty('--shift', String(s.shift))
  sky.style.setProperty('--lift', String(s.lift ?? 0))
  sky.style.setProperty('--rise', String(s.rise))
  if (name === 'orbits') run = Date.now()
  show(s.look) // the camera turns to it
  if (s.zoom) space.zoom(s.zoom)
  if (s.tilt) space.turn(0, s.tilt)
  mark()
  if (s.look) show() // and nothing stays chosen
}
function choose(b: Body) {
  picked = picked === b ? null : b
  mark()
  show()
}

/* The words that follow the sky ------------------------------------------------ */

const list = new Map<Body, { button: HTMLButtonElement; place: HTMLElement }>()
for (const b of PLANETS.filter((x) => x !== 'Ketu')) {
  const item = document.createElement('li')
  item.innerHTML = `<button type="button" aria-pressed="false"><b>${NUMERALS[b]}</b><span>${NAMES[b]}</span><span></span></button>`
  const button = item.firstElementChild as HTMLButtonElement
  button.addEventListener('click', () => choose(b))
  $('list').append(item)
  list.set(b, { button, place: button.lastElementChild as HTMLElement })
}
function tell() {
  const now = Date.now(), where = longitudes(now, true)
  list.forEach(({ place }, b) => (place.textContent = placeOf(where[PLANETS.indexOf(b)])))
  $('now-place').textContent = `ราศี${placeOf(where[PLANETS.indexOf('Saturn')])}`
  $('now-time').textContent = `${dateOf(now)} เวลา ${timeOf(now)} น. ตามเวลาไทย`
}

/* A birth ---------------------------------------------------------------------- */

const beams = $<SVGSVGElement>('beams')
const beam = new Map(PLANETS.map((b) => {
  const [line, light] = ['', 'light'].map((name) => {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    path.setAttribute('class', name)
    path.style.stroke = INK[b]
    path.style.animationDelay = `${-PLANETS.indexOf(b) * 0.37}s`
    beams.append(path)
    return path
  })
  return [b, { line, light }]
}))
let cells = new Map<Body, SVGTextElement>()

function draw() {
  const where = longitudes(birth, real)
  cells = wheel($<SVGSVGElement>('wheel'), where, SIGNS, NUMERALS)
  for (const [b, node] of cells) {
    node.style.fill = INK[b]
    node.setAttribute('tabindex', '0')
    node.setAttribute('role', 'button')
    node.setAttribute('aria-label', `${NAMES[b]} ${placeOf(where[PLANETS.indexOf(b)])}`)
    node.addEventListener('click', () => choose(b))
    node.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(b) } })
  }
  $('chart-title').textContent = `${dateOf(birth)} เวลา ${timeOf(birth)} น.`
  $('source-note').textContent = real
    ? 'ตำแหน่งที่ดาวอยู่จริงตามดาราศาสตร์ วัดบนจักรราศีแบบลาหิรี ส่วนเกตุไทยมีเฉพาะในสุริยยาตร์'
    : 'ตำแหน่งตามคัมภีร์ที่โหรไทยใช้ และเป็นแบบที่โปรแกรมใช้ผูกดวง ลัคนาต้องใช้ที่เกิดด้วย โปรแกรมคำนวณให้'
  mark()
}
/** Shows everywhere which body is chosen. */
function mark() {
  marks.forEach((node, b) => node.classList.toggle('on', b === picked))
  list.forEach(({ button }, b) => button.setAttribute('aria-pressed', String(b === picked)))
  cells.forEach((node, b) => node.classList.toggle('on', b === picked))
  $('wheel').querySelector('#bodies')?.classList.toggle('picked', !!picked)
  beams.classList.toggle('picked', !!picked)
  beam.forEach(({ line, light }, b) => { line.classList.toggle('on', b === picked); light.classList.toggle('on', b === picked) })
  $('chart-pick').textContent = picked && scene === 'birth' ? `${NAMES[picked]} ${placeOf(longitudes(birth, real)[PLANETS.indexOf(picked)])}` : 'กดเลขดาวเพื่อดูที่มา'
}
/** From each body in the sky down to its numeral in the chart. */
function aim() {
  beams.classList.toggle('far', $('chart').getBoundingClientRect().top > innerHeight * 0.8)
  for (const [b, { line, light }] of beam) {
    const mark = marks.get(b)!, cell = cells.get(b)
    if (!cell || mark.style.visibility === 'hidden') { line.setAttribute('d', ''); light.setAttribute('d', ''); continue }
    const from = mark.getBoundingClientRect(), to = cell.getBoundingClientRect()
    const [x1, y1, x2, y2] = [from.x + from.width / 2, from.bottom + 4, to.x + to.width / 2, to.y + to.height / 2]
    const d = `M${x1.toFixed(1)} ${y1.toFixed(1)}Q${((x1 + x2) / 2).toFixed(1)} ${(Math.min(y1, y2) - 30).toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`
    line.setAttribute('d', d)
    light.setAttribute('d', d)
  }
}

const day = $<HTMLSelectElement>('day'), month = $<HTMLSelectElement>('month'), year = $<HTMLInputElement>('year'), time = $<HTMLInputElement>('time')
for (let i = 1; i <= 31; i++) day.add(new Option(String(i), String(i)))
MONTHS.forEach((m, i) => month.add(new Option(m, String(i))))
{
  const d = new Date(birth + THAI)
  day.value = String(d.getUTCDate())
  month.value = String(d.getUTCMonth())
  year.value = String(d.getUTCFullYear() + 543)
  time.value = timeOf(birth)
}
$('form').addEventListener('submit', (e) => {
  e.preventDefault()
  const now = new Date(Date.now() + THAI).getUTCFullYear() + 543
  const be = Number(year.value.replace(/[๐-๙]/g, (c) => String(c.charCodeAt(0) - 0x0e50)))
  const [h, m] = time.value.split(':').map(Number)
  const at = Date.UTC(be - 543, Number(month.value), Number(day.value), h, m) - THAI
  let error = '', wrong: HTMLElement | null = null
  // Thailand keeps UTC+7 since April 2463.
  if (!Number.isInteger(be) || be < 2464 || be > now) [error, wrong] = [`ใส่ปี พ.ศ. ระหว่าง 2464 ถึง ${now}`, year]
  else if (!time.value) [error, wrong] = ['ใส่เวลาเกิด ถ้าไม่รู้ให้ใส่ 12:00', time]
  else if (new Date(at + THAI).getUTCDate() !== Number(day.value)) [error, wrong] = [`${MONTHS[Number(month.value)]} ${be} ไม่มีวันที่ ${day.value}`, day]
  for (const x of [day, year, time]) x.setAttribute('aria-invalid', String(x === wrong))
  $('error').textContent = error
  if (wrong) { wrong.focus(); return }
  birth = at
  picked = null
  draw()
  show()
  if (matchMedia('(max-width: 900px)').matches) $('chart').scrollIntoView({ block: 'end' })
})
$('source').addEventListener('change', (e) => { real = (e.target as HTMLInputElement).value === 'real'; draw(); show() })

/* Time that runs ----------------------------------------------------------------- */

const button = $('run')
const say = () => (button.textContent = running ? 'หยุดเวลา' : 'ให้เวลาเดิน')
button.addEventListener('click', () => { running = !running; say() })
say()

let last = performance.now(), told = 0
function frame(now: number) {
  requestAnimationFrame(frame)
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  if (now - told > 5000) { told = now; tell(); if (scene !== 'orbits' && scene !== 'birth') show() }
  if (!awake) return
  if (scene === 'orbits') {
    if (running) { run += dt * 9 * DAY; show() }
    $('run-time').textContent = dateOf(run)
  }
  const { turn, view } = SCENES[scene]
  if (turn && !still() && !hand) space.turn(turn * dt * (view === 'near' ? Math.cos((now - entered) / 9000) : 1), 0)
  if (scene === 'birth') aim()
}

/* The hand turns the sky ----------------------------------------------------------- */

let hand: { x: number; y: number } | null = null
stage.addEventListener('pointerdown', (e) => {
  if (e.button || (e.target as Element).closest('button')) return
  hand = { x: e.clientX, y: e.clientY }
  stage.setPointerCapture(e.pointerId)
  stage.classList.add('held')
})
stage.addEventListener('pointermove', (e) => {
  if (!hand) return
  const k = scene === 'why' ? -0.08 : 0.25 // on the Earth one turns the head
  space.turn((hand.x - e.clientX) * k, (e.clientY - hand.y) * k)
  hand = { x: e.clientX, y: e.clientY }
})
const release = () => { hand = null; stage.classList.remove('held') }
stage.addEventListener('pointerup', release)
stage.addEventListener('pointercancel', release)

/* Which part of the page is read ----------------------------------------------------- */

draw()
tell()
const watch = new IntersectionObserver((seen) => {
  for (const x of seen) if (x.isIntersecting) enter((x.target as HTMLElement).dataset.scene as Name)
}, { rootMargin: '-50% 0px -50% 0px' })
document.querySelectorAll('[data-scene]').forEach((x) => watch.observe(x))
// Under the solid part nobody sees the sky, so it rests.
new IntersectionObserver(([x]) => {
  const covered = x.intersectionRatio > 0 && x.boundingClientRect.top <= 0 && x.boundingClientRect.bottom >= innerHeight
  if (covered === !awake) return
  awake = !covered
  if (covered) space.rest()
  else { label(); enter(scene) }
}, { threshold: Array.from({ length: 101 }, (_, i) => i / 100) }).observe($('solid'))
requestAnimationFrame(frame)

/* The installers: vite.site.config.ts copies them to download/ beside the page and defines __DOWNLOADS__. */

declare const __DOWNLOADS__: { version: string; files: { key: string; file: string; bytes: number; sha256: string }[] }

for (const file of __DOWNLOADS__.files) {
  const link = document.getElementById(`dl-${file.key}`) as HTMLAnchorElement | null
  if (!link) continue
  link.href = `./download/${file.file}`
  link.title = `${file.file} · SHA-256 ${file.sha256}`
  const size = link.querySelector('.size')
  if (size) size.textContent = `${(file.bytes / 2 ** 20).toFixed(1)} MB`
}
const downloadVersion = document.getElementById('download-version')
if (downloadVersion) downloadVersion.textContent = `รุ่น ${__DOWNLOADS__.version}`
