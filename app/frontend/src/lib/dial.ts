// Draws จักรราศี and moves the planets on it. Everything on the dial hangs on
// springs, so another moment, person, division or size of the rings is a glide
// and not a new picture. The rules of the drawing are those of geometry.ts.
import {
  bodiesIn, crossLines, decanateLord, decanateOf, decanatePoison, dialAngle, navamsaLord, polar, rays, ringSpots, signAngle, spots, spread, tangent,
} from './geometry'
import { Loop, Spring, nearest } from './motion'
import type { Spot } from './path'
import { degrees } from './text'
import { PLANETS, type Body, type Division, type Names, type Placement } from './types'

export interface DialView {
  /** The chart whose planets stand on the inner ring. */
  chart: Division | null
  /** The planets of the inner ring of navamsas; those of the sky follow by themselves. */
  d9: Division | null
  /** The planets of a moment. With a chart they stand on a ring of their own. */
  sky: Spot[] | null
  /** All rings: navamsas, mansions, rerk and decanates, and ตรียางค์พิษ. */
  full: boolean
  selected: Body | null
}

const RIM = 382
const CROSS = { r: 176, h: 36 }
const ALL: Body[] = ['Lagna', ...PLANETS]
const cos = (degrees: number) => Math.cos((degrees * Math.PI) / 180)
const sin = (degrees: number) => Math.sin((degrees * Math.PI) / 180)
const f1 = (n: number) => n.toFixed(1)

function el(tag: string, attributes: Record<string, string | number>, parent: Element): SVGElement {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value))
  parent.append(node)
  return node
}

/** A planet beside the dial: the dot on the rim, the line, the numeral and its degrees. */
interface Mark {
  set: 'n' | 't'; body: Body
  line: SVGElement; dot: SVGElement; badge: SVGElement; label: SVGElement; poison: SVGElement
  lon: Spring; at: Spring; r: Spring; shown: Spring; labelled: Spring
  text: string; written: string; kind: string; tip: string; wide: boolean; hover: boolean; visible: boolean
}
/** The middle of the dial on the page, and the size of one of its units there. */
interface Box { x: number; y: number; unit: number }
interface Numeral { node: SVGElement; x: Spring; y: Spring; size: Spring; shown: Spring }

export class Dial {
  #names: Names
  #view: DialView = { chart: null, d9: null, sky: null, full: false, selected: null }
  #loop = new Loop((dt) => this.#draw(dt))

  #rings: SVGElement[]
  #plain: SVGElement
  #fine: SVGElement
  #nines: SVGElement
  /** The cells of the poison decanates, by decanate 0-35. */
  #poisons: Map<number, Element>
  #cross: SVGElement
  #second: SVGElement
  #circle: SVGElement
  #ticks: SVGElement
  #signs: { node: SVGElement; name: SVGElement; house: SVGElement }[]
  #numerals = new Map<Body, Numeral>()
  #marks: Mark[]
  #houses = ''
  #ninth = ''

  #scale = new Spring(1.16)
  #middle = new Spring(1.9)
  #signR = new Spring(390)
  #side = new Spring(0)
  /** Where the page had the dial before it gave it another place, and what is left of the way from there. */
  #held: Box | null = null
  #dx = new Spring(0)
  #dy = new Spring(0)
  #grow = new Spring(1)

  constructor(private svg: SVGSVGElement, names: Names, private pick: (body: Body | null) => void) {
    this.#names = names
    svg.replaceChildren()
    const quiet = { 'aria-hidden': 'true' }
    this.#fine = el('g', { class: 'fade', ...quiet }, svg)
    this.#plain = el('g', { class: 'fade', ...quiet }, svg)
    const rim = el('g', quiet, svg)
    this.#cross = el('g', quiet, svg)
    this.#second = el('g', { class: 'fade', ...quiet }, svg)
    const lines = el('g', quiet, svg)
    const signs = el('g', quiet, svg)
    const badges = el('g', {}, svg)
    this.#rings = [this.#fine, this.#plain, rim]

    const ring = (r: number) => `<circle class="line" cx="500" cy="500" r="${r}"/>`
    rim.innerHTML = `${ring(RIM)}${ring(394)}<path class="tick" d="${rays(72, RIM, 394)}"/><path class="strong" d="${rays(12, RIM, 404)}"/>`
    this.#plain.innerHTML = `<path class="line" d="${rays(12, 290, RIM)}"/>`
    this.#fine.innerHTML = this.#fineRings(ring)
    this.#nines = el('g', {}, this.#fine)
    this.#poisons = new Map([...this.#fine.querySelectorAll('[data-poison]')].map((n) => [Number(n.getAttribute('data-poison')), n]))
    this.#cross.innerHTML = `<circle class="strong" r="${CROSS.r}"/><path class="strong" d="${crossLines(CROSS, 0)}"/>`
    this.#circle = el('circle', { class: 'line' }, this.#second)
    this.#ticks = el('path', { class: 'strong' }, this.#second)
    this.#second.style.opacity = '0'
    const [R, T] = [446, 7]
    this.#circle.setAttribute('r', String(R))
    this.#ticks.setAttribute('d', Array.from({ length: 12 }, (_, i) => `M${polar(75 + i * 30, R - T, 0)}L${polar(75 + i * 30, R + T, 0)}`).join(''))

    for (const body of ALL) {
      const node = el('text', { class: body === 'Lagna' ? 'planet lagna' : 'planet', 'font-size': body === 'Lagna' ? 26 : 31, 'data-body': body }, this.#cross)
      node.textContent = names.numerals[body]
      // For the mouse alone: the numeral beside the dial is the button for everybody.
      node.addEventListener('click', () => this.pick(this.#view.selected === body ? null : body))
      this.#numerals.set(body, { node, x: new Spring(0, 9), y: new Spring(0, 9), size: new Spring(0, 9), shown: new Spring(0, 9) })
    }
    this.#signs = names.signs.map((text) => {
      const node = el('g', { class: 'halo' }, signs)
      const name = el('text', { 'font-size': 26, 'font-weight': 600 }, node)
      const house = el('text', { class: 'quiet', 'font-size': 21, y: 14 }, node)
      name.textContent = text
      return { node, name, house }
    })
    this.#marks = [...ALL.map((b) => this.#mark('n', b, lines, badges)), ...PLANETS.map((b) => this.#mark('t', b, lines, badges))]
  }

  #fineRings(ring: (r: number) => string): string {
    const { numerals, nakshatras, rerks } = this.#names
    const along = (text: string, a: number, r: number, size: number, weight: number, quiet = false) => {
      const [x, y] = polar(a, r)
      return `<text${quiet ? ' class="quiet"' : ''} x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" transform="rotate(${tangent(a)} ${x} ${y})">${text}</text>`
    }
    // The poison decanates: the kind stands under the lord, on both halves of the ring.
    let d = ''
    for (let i = 0; i < 36; i++) {
      const kind = decanatePoison(i)
      if (!kind) continue
      const [from, middle, to] = [0, 5, 10].map((by) => dialAngle(i * 10 + by))
      const [lord, under] = middle % 360 < 180 ? [262.5, 245] : [245.5, 263]
      d += `<g class="poison" data-poison="${i}"><path d="M${polar(from, 236)}A236 236 0 0 0 ${polar(to, 236)}L${polar(to, 272)}A272 272 0 0 1 ${polar(from, 272)}Z"/>`
      d += `${along(numerals[decanateLord(i)], middle, lord, 16, 500)}${along(kind, middle, under, 13.5, 600)}</g>`
    }
    d += [350, 272, 236].map(ring).join('')
    d += `<path class="tick" d="${rays(360, RIM, 388)}"/><path class="line" d="${rays(108, 350, RIM)}${rays(27, 272, 350)}${rays(36, 236, 272)}${rays(12, 176, 236)}"/>`
    for (let i = 0; i < 108; i++) d += along(numerals[navamsaLord(i)], dialAngle(((i + 0.5) * 10) / 3), 366, 16, 400, true)
    for (let i = 0; i < 27; i++) {
      const a = dialAngle(((i + 0.5) * 40) / 3)
      d += along(nakshatras[i], a, 332, 16, 400, true) + along(rerks[i % 9], a, 302, 17, 600)
    }
    for (let i = 0; i < 36; i++) if (!decanatePoison(i)) d += along(numerals[decanateLord(i)], dialAngle(i * 10 + 5), 254, 19, 500)
    return d
  }

  #mark(set: 'n' | 't', body: Body, lines: SVGElement, badges: SVGElement): Mark {
    const line = el('path', { class: 'lead' }, lines)
    const dot = el('circle', { class: 'dot', r: 5 }, lines)
    const label = el('text', { class: 'halo', 'font-size': 21, 'font-weight': 500, 'aria-hidden': 'true' }, badges)
    const poison = el('text', { class: 'halo', 'font-size': 19, 'font-weight': 700, 'aria-hidden': 'true' }, badges)
    const badge = el('g', { class: 'badge', role: 'button', tabindex: -1, 'data-badge': set + body }, badges)
    el('circle', { class: 'back', r: 19 }, badge)
    el('circle', { class: 'ring', r: 25 }, badge)
    el('text', { class: body === 'Lagna' ? 'planet lagna' : 'planet', 'font-size': body === 'Lagna' ? 38 : 47, y: -1 }, badge).textContent = this.#names.numerals[body]
    if (body === 'Lagna') for (const n of [line, dot]) n.classList.add('lagna')
    const m: Mark = {
      set, body, line, dot, badge, label, poison, lon: new Spring(0, 16), at: new Spring(0, 12), r: new Spring(520, 10),
      shown: new Spring(0, 9), labelled: new Spring(0, 9), text: '', written: '', kind: '', tip: '', wide: false, hover: false, visible: true,
    }
    // The same choice as the row in the list, so both can be reached by keyboard.
    const toggle = () => this.pick(this.#view.selected === body ? null : body)
    badge.addEventListener('click', toggle)
    badge.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return
      e.preventDefault()
      e.stopPropagation()
      toggle()
    })
    const over = (on: boolean) => () => { m.hover = on; this.#loop.wake() }
    badge.addEventListener('pointerenter', over(true))
    badge.addEventListener('pointerleave', over(false))
    return m
  }

  stop() { this.#loop.stop() }

  /** Where the badge of a planet of the chart comes to rest, from the middle of the dial. */
  spot(body: Body): { x: number; y: number } {
    const { at, r } = this.#marks.find((m) => m.set === 'n' && m.body === body)!
    const a = dialAngle(at.to)
    return { x: r.to * cos(a), y: -r.to * sin(a) }
  }

  #box(): Box | null {
    const r = this.svg.getBoundingClientRect()
    return r.width ? { x: r.x + r.width / 2, y: r.y + r.height / 2, unit: Math.min(r.width / 1280, r.height / 1112) } : null
  }

  /** Call it before the page gives the dial another place: the next show glides there from here. */
  hold() { this.#held = this.#box() }

  #settle() {
    const from = this.#held
    this.#held = null
    if (!from) return
    this.svg.style.transform = ''
    const to = this.#box()
    if (!to) return
    this.#dx.x = from.x - to.x
    this.#dy.x = from.y - to.y
    this.#grow.x = from.unit / to.unit
    this.#move() // before anything is painted
  }
  #move() {
    const [x, y, k] = [this.#dx.x, this.#dy.x, this.#grow.x]
    this.svg.style.transform = x || y || k !== 1 ? `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${k.toFixed(4)})` : ''
  }

  /** Sets the goal of every spring. */
  show(view: DialView) {
    this.#view = view
    this.#settle()
    const { chart, sky, full, selected } = view
    const both = !!chart && !!sky
    this.#scale.set(full ? (both ? 0.78 : 1.05) : both ? 0.92 : 1.16)
    const rim = RIM * this.#scale.to
    this.#middle.set((full ? 1 : 290 / 176) * this.#scale.to)
    this.#signR.set(full ? rim + (both ? 32 : 36) : 336 * this.#scale.to)
    this.#side.set(full ? 20 : 0)
    this.#fine.style.opacity = full ? '1' : '0'
    this.#plain.style.opacity = full ? '0' : '1'
    this.#second.style.opacity = both ? '1' : '0'

    this.#place('n', chart?.placements ?? null, rim + (full ? (both ? 94 : 92) : both ? 44 : 56), !both, both)
    this.#place('t', sky, both ? 496 : rim + (full ? 92 : 56), true, both)
    for (const m of this.#marks) {
      const on = m.body === selected
      m.badge.classList.toggle('on', on)
      m.badge.classList.toggle('quiet', both && m.set === 'n')
      m.line.classList.toggle('on', on)
      m.dot.classList.toggle('open', both && m.set === 't')
      m.badge.setAttribute('aria-pressed', String(on))
      m.badge.setAttribute('tabindex', m.shown.to ? '0' : '-1')
      m.badge.style.pointerEvents = m.shown.to ? '' : 'none'
    }
    this.svg.classList.toggle('picked', !!selected)

    this.#inner(chart?.placements ?? sky ?? [], full)
    const lagna = chart?.lagnaSign ?? 0
    if (this.#houses !== String(lagna)) {
      this.#houses = String(lagna)
      this.#signs.forEach((s, i) => {
        // Houses count from the lagna, so a sky without a chart has none.
        s.house.textContent = lagna ? this.#names.houses[(i + 13 - lagna) % 12] : ''
        s.name.setAttribute('y', lagna ? '-13' : '0')
      })
    }
    // Those of the planets in the middle of the dial.
    const taken = new Set((chart?.placements ?? sky ?? []).map(decanateOf))
    for (const [i, cell] of this.#poisons) cell.classList.toggle('on', taken.has(i))
    if (full) this.#ninths(view.d9?.placements ?? (sky ?? []).map((p) => ({ body: p.body, sign: (Math.floor((p.longitude * 9) / 30 + 1e-9) % 12) + 1 })))
    this.#loop.wake()
  }

  #place(set: 'n' | 't', list: readonly (Spot | Placement)[] | null, base: number, labels: boolean, both: boolean) {
    const badges = new Map(list ? spread(list as Placement[], labels ? 5.2 : 4.4).map((b) => [b.body, b]) : [])
    for (const m of this.#marks) {
      if (m.set !== set) continue
      const b = badges.get(m.body)
      if (!b) {
        m.shown.set(0)
        m.r.set(base + 50)
        continue
      }
      const p = list!.find((x) => x.body === m.body)!
      const here = [...badges.values()].filter((x) => x.sign === b.sign)
      const side = this.#view.full && (set === 'n' || !both) ? 18 * Math.abs(cos(dialAngle(b.at))) : 0
      m.text = degrees(p.degreeInSign)
      const kind = this.#view.full && decanatePoison(decanateOf(p))
      if (m.kind !== (kind ? `พิษ${kind}` : '')) m.poison.textContent = m.kind = kind ? `พิษ${kind}` : ''
      m.wide = labels && (here.length < 3 || b.tier === Math.max(...here.map((x) => x.tier)))
      m.lon.to = nearest(m.lon.x, b.longitude)
      m.at.to = nearest(m.at.x, b.at)
      m.r.set(base + b.tier * 46 + side)
      m.shown.set(1)
      if (m.shown.x < 0.02) { // it comes in where it belongs
        m.lon.x = m.lon.to
        m.at.x = m.at.to
        m.r.x = m.r.to + 30
      }
      const tip = `${this.#names.bodies[m.body]}${both && set === 't' ? 'จร' : ''} ${this.#names.signs[p.sign - 1]} ${m.text}`
      if (m.tip !== tip) m.badge.setAttribute('aria-label', (m.tip = tip))
    }
  }

  /** The numerals in the square and cross. */
  #inner(list: readonly (Spot | Placement)[], full: boolean) {
    const gap = full ? 28 : 23
    for (const n of this.#numerals.values()) {
      n.shown.set(0)
      n.node.style.pointerEvents = 'none'
    }
    for (let sign = 1; sign <= 12; sign++) {
      const bodies = bodiesIn(list as Placement[], sign)
      spots(CROSS, sign, bodies.length, gap).forEach((s, i) => {
        const n = this.#numerals.get(bodies[i])!
        const fresh = n.shown.x < 0.02
        n.x.set(s.x, fresh)
        n.y.set(-s.y, fresh)
        n.size.set(((full ? 1.1 : 0.86) * s.gap) / gap)
        n.shown.set(1)
        n.node.style.pointerEvents = ''
      })
    }
  }

  #ninths(list: { body: Body; sign: number }[]) {
    const key = list.map((p) => p.sign).join()
    if (key === this.#ninth) return
    this.#ninth = key
    this.#nines.innerHTML = ringSpots(list as Placement[]).map((s) => {
      const [x, y] = polar(s.angle, s.r)
      return `<text class="${s.body === 'Lagna' ? 'planet lagna' : 'quiet'}" x="${x}" y="${y}" font-size="${s.size}" font-weight="500" transform="rotate(${tangent(s.angle)} ${x} ${y})">${this.#names.numerals[s.body]}</text>`
    }).join('')
  }

  #draw(dt: number): boolean {
    let busy = false
    const go = (s: Spring) => {
      if (s.step(dt)) busy = true
      return s.x
    }
    for (const s of [this.#dx, this.#dy, this.#grow]) go(s)
    this.#move()
    const k = go(this.#scale)
    const rim = RIM * k
    for (const ring of this.#rings) ring.setAttribute('transform', `scale(${k.toFixed(4)}) translate(-500 -500)`)
    this.#cross.setAttribute('transform', `scale(${go(this.#middle).toFixed(4)})`)
    const [signR, side] = [go(this.#signR), go(this.#side)]
    this.#signs.forEach((s, i) => {
      const a = signAngle(i + 1)
      s.node.setAttribute('transform', `translate(${polar(a, signR + side * Math.abs(cos(a)), 0)})`)
    })
    for (const n of this.#numerals.values()) {
      n.node.setAttribute('transform', `translate(${f1(go(n.x))} ${f1(go(n.y))}) scale(${go(n.size).toFixed(3)})`)
      n.node.style.opacity = go(n.shown).toFixed(2)
    }
    const both = !!this.#view.chart && !!this.#view.sky
    for (const m of this.#marks) {
      const shown = go(m.shown)
      const visible = shown > 0.01
      if (visible !== m.visible) {
        m.visible = visible
        for (const n of [m.line, m.dot, m.badge, m.label, m.poison]) n.style.display = visible ? '' : 'none'
      }
      const [lon, at, r] = [go(m.lon), go(m.at), go(m.r)]
      m.labelled.set(m.wide || m.hover || m.body === this.#view.selected ? 1 : 0)
      const labelled = go(m.labelled)
      if (!visible) continue
      const base = both && m.set === 't' ? 446 : rim
      const [a, b] = [dialAngle(lon), dialAngle(at)]
      const [dx, dy] = [base * cos(a), -base * sin(a)]
      const [x, y] = [r * cos(b), -r * sin(b)]
      const out = (base + 12) / base
      m.dot.setAttribute('cx', f1(dx))
      m.dot.setAttribute('cy', f1(dy))
      m.line.setAttribute('d', `M${f1(dx)} ${f1(dy)}L${f1(dx * out)} ${f1(dy * out)}L${f1(x)} ${f1(y)}`)
      m.badge.setAttribute('transform', `translate(${f1(x)} ${f1(y)})`)
      const far = r + 37 + 25 * Math.abs(cos(b))
      m.label.setAttribute('x', f1(far * cos(b)))
      m.label.setAttribute('y', f1(-far * sin(b)))
      // On the side of the degrees away from the numeral, which is below them on the upper half.
      m.poison.setAttribute('x', f1(far * cos(b)))
      m.poison.setAttribute('y', f1(-far * sin(b) + ((far - r) * sin(b) > 15 ? -25 : 25)))
      if (m.written !== m.text) m.label.textContent = m.written = m.text
      const opacity = shown.toFixed(2)
      m.dot.style.opacity = m.badge.style.opacity = m.line.style.strokeOpacity = opacity
      m.label.style.opacity = m.poison.style.opacity = (shown * labelled).toFixed(2)
    }
    return busy
  }
}
