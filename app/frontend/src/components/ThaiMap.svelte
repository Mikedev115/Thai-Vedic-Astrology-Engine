<script lang="ts">
  import { tick } from 'svelte'
  import { Dots, WAVE } from '../lib/dots'
  import { FLAT, flat, lattice, STEP, type Land } from '../lib/lattice'
  import { Loop, Spring, still } from '../lib/motion'
  import type { Place } from '../lib/types'

  // The whole country behind the sheet. A click picks the nearest district and flies to its
  // province; the mouse wheel and dragging move the map by hand. The lines through the chosen
  // point are its latitude and longitude, the two numbers the chart is calculated from.
  let { places, province, chosen, point, within, onpick, onhome }: {
    places: Place[]; province: string; chosen: Place | null
    /** The coordinates of the form, also when they are no district; null when they are not right. */
    point: { lat: number; lon: number } | null
    /** The provinces of the region, or null for all. */
    within: string[] | null
    onpick: (p: Place | null) => void
    onhome: () => void
  } = $props()

  // Two canvases: the graphics card draws the points on the lower one, and the lines and names
  // lie over them. Where there is no graphics card, the upper one draws everything.
  let ground: HTMLCanvasElement
  let canvas: HTMLCanvasElement
  let gpu: Dots | null = null
  let room: HTMLElement
  let pen: CanvasRenderingContext2D
  let [width, height, density] = [0, 0, 1]
  /** The part of the canvas that no card covers. */
  let free = { left: 0, right: 0, top: 0, bottom: 0 }
  let started = false
  let over: Place | null = null
  let tip = $state<{ x: number; y: number; p: Place } | null>(null)
  let away = $state(false)
  let dragging = $state(false)

  // zoom is a logarithm, so that flying in and out feels even.
  const [x, y, zoom] = [new Spring(0, 7), new Spring(0, 7), new Spring(4, 7)]
  const [markX, markY] = [new Spring(0, 10), new Spring(0, 10)]
  const close = new Spring(0, 9)
  let home = 4 // the zoom that shows the country
  let born = -1 // seconds since the map appeared
  let ping = 9 // seconds since something was picked

  const lands = $derived(lattice(places))
  const points = $derived(places.map((p) => ({ p, ...flat(p) })))
  const glow: Spring[] = []
  const bright = $derived(new Float32Array(lands.length))
  const onMap = $derived(point && point.lat > 5 && point.lat < 21 && point.lon > 96.5 && point.lon < 106.5 ? point : null)

  const loop = new Loop((dt) => {
    close.set(closeness())
    const near = close.x
    let more = [x, y, zoom, markX, markY, close].map((s) => s.step(dt)).includes(true)
    lands.forEach((land, i) => {
      const s = (glow[i] ??= new Spring(0, 9))
      s.set(light(land.province, near))
      if (s.step(dt)) more = true
      bright[i] = s.x
    })
    if (born >= 0) born += dt
    ping += dt
    paint()
    return more || waiting || (born >= 0 && born < 2 && !still()) || (ping < 1.1 && !still())
  })

  const ramp = (v: number, a: number, b: number) => Math.min(1, Math.max(0, (v - a) / (b - a)))
  /** 0 when the country is seen, 1 when the districts are far enough apart to be named. */
  const closeness = () => (province ? ramp(Math.exp(zoom.x - home), 1.8, 3) : ramp(Math.exp(zoom.x - home), 3.5, 6))
  function light(name: string, near: number) {
    if (name === province) return 0.95 - 0.55 * near
    if (name === over?.province) return 0.62 - 0.2 * near
    if (within && !within.includes(name)) return 0.09
    if (name === chosen?.province && !province) return 0.8
    return province ? 0.17 : 0.42
  }

  const middle = () => [(free.left + free.right) / 2, (free.top + free.bottom) / 2]
  const across = (lon: number) => middle()[0] + (lon - x.x) * Math.exp(zoom.x)
  const down = (lat: number) => middle()[1] - (lat - y.x) * Math.exp(zoom.x)

  /** On the box around them, because its parts are there before it. It reads nothing that changes, or it would run again. */
  function setUp() {
    const node = canvas
    pen = node.getContext('2d')!
    gpu = Dots.on(ground)
    const size = new ResizeObserver(() => {
      const d = (density = devicePixelRatio || 1)
      width = node.clientWidth
      height = node.clientHeight
      node.width = ground.width = Math.round(width * d)
      node.height = ground.height = Math.round(height * d)
      labels.clear()
      pen.setTransform(d, 0, 0, d, 0, 0)
      free = { left: room.offsetLeft, right: room.offsetLeft + room.offsetWidth, top: room.offsetTop, bottom: room.offsetTop + room.offsetHeight }
      look(!started)
    })
    size.observe(node)
    size.observe(room)
    // Not in the markup: listeners there cannot say that they may stop the scrolling.
    node.addEventListener('wheel', turn, { passive: false })
    return () => {
      size.disconnect()
      node.removeEventListener('wheel', turn)
      loop.stop()
      gpu?.free()
    }
  }

  function fit(seen: Land[], edge: number) {
    const [left, right, low, high] = [
      Math.min(...seen.map((l) => l.box[0])), Math.max(...seen.map((l) => l.box[1])),
      Math.min(...seen.map((l) => l.box[2])), Math.max(...seen.map((l) => l.box[3])),
    ]
    const [w, h] = [free.right - free.left - edge * 2, free.bottom - free.top - edge * 2]
    return { x: (left + right) / 2, y: (low + high) / 2, zoom: Math.log(Math.max(4, Math.min(w / (right - left), h / (high - low)))) }
  }

  /** Moves until the province, the region or the country fills the free part. */
  function look(now = false) {
    if (!width || !lands.length) return
    home = fit(lands, 8).zoom
    const seen = lands.filter((l) => (province ? l.province === province : !within || within.includes(l.province)))
    const goal = fit(seen, province || within ? 48 : 8)
    x.set(goal.x, now)
    y.set(goal.y, now)
    zoom.set(goal.zoom, now)
    if (!started) {
      started = true
      born = still() ? 9 : 0
    }
    away = !!province || !!within
    loop.wake()
  }
  $effect(() => {
    if (lands.length) gpu?.load(lands)
  })
  $effect(() => {
    void [lands, province, within]
    look()
  })
  let first = true
  $effect(() => {
    void chosen
    if (onMap) {
      const p = flat(onMap)
      markX.set(p.x, first)
      markY.set(p.y, first)
      if (!first) ping = 0
      first = false
    }
    loop.wake()
  })

  /* Drawing */
  type Box = [left: number, top: number, right: number, bottom: number]
  type Write = (text: string, px: number, py: number, o: { alpha: number; bold?: boolean; size?: number; centre?: boolean; always?: boolean }) => void
  /** What the graphics card does, by hand. */
  function dots(land: Land, bright: number, z: number, size: number, shown: number[]) {
    const [cx, cy] = middle()
    const [l, r] = [x.x - (cx + 8) / z, x.x + (width - cx + 8) / z]
    const [b, t] = [y.x - (height - cy + 8) / z, y.x + (cy + 8) / z]
    if (land.box[1] < l || land.box[0] > r || land.box[3] < b || land.box[2] > t) return
    pen.globalAlpha = bright
    pen.beginPath()
    land.dots.forEach((list, level) => {
      if (!shown[level]) return
      for (let n = 0; n < list.length; n += 2) {
        const [a, c] = [list[n], list[n + 1]]
        if (a < l || a > r || c < b || c > t) continue
        let radius = size * shown[level]
        if (born < 2) radius *= ramp(born - Math.hypot(a - markX.x, c - markY.x) * WAVE.delay, 0, WAVE.rise)
        if (radius <= 0.05) continue
        const [px, py] = [cx + (a - x.x) * z, cy - (c - y.x) * z]
        pen.moveTo(px + radius, py)
        pen.arc(px, py, radius, 0, 7)
      }
    })
    pen.fill()
  }

  /** A name with its halo, drawn once and then copied. Only a few new ones in a frame, so that none is late. */
  const labels = new Map<string, { width: number; image?: HTMLCanvasElement }>()
  const [TALL, HALO, FEW] = [30, 4, 5]
  let made = 0
  let waiting = false
  function label(text: string, font: string, fill: string, halo: string) {
    const key = text + font + fill + halo
    let l = labels.get(key)
    if (!l) {
      pen.font = font
      labels.set(key, (l = { width: pen.measureText(text).width }))
    }
    return l
  }
  function draw(text: string, width: number, font: string, fill: string, halo: string) {
    const image = document.createElement('canvas')
    image.width = Math.ceil((width + HALO * 2) * density)
    image.height = TALL * density
    const ink = image.getContext('2d')!
    ink.scale(density, density)
    ink.font = font
    ink.textBaseline = 'middle'
    ink.lineJoin = 'round'
    ink.lineWidth = 6
    ink.strokeStyle = halo
    ink.strokeText(text, HALO, TALL / 2)
    ink.fillStyle = fill
    ink.fillText(text, HALO, TALL / 2)
    return image
  }
  const whole = (v: number) => Math.round(v * density) / density

  function paint() {
    if (!width || !lands.length) return
    const style = getComputedStyle(canvas)
    const [ink, mute, bg] = ['ink', 'mute', 'bg'].map((c) => style.getPropertyValue(`--${c}`))
    const family = style.fontFamily
    const z = Math.exp(zoom.x)
    const near = close.x
    const coarse = STEP * 4 * z
    const shown = [1, ramp(coarse, 9, 15), ramp(coarse, 20, 34)]
    const size = Math.min(2.3, Math.max(0.9, (coarse * 0.25) / (1 + shown[1]) / (1 + shown[2])))
    made = 0
    waiting = false
    pen.clearRect(0, 0, width, height)
    if (gpu && !gpu.lost) {
      const [cx, cy] = middle()
      gpu.draw({ width, height, density, x: x.x, y: y.x, cx, cy, zoom: z, size, shown, from: [markX.x, markY.x], born, glow: bright, ink })
    } else {
      pen.fillStyle = ink
      lands.forEach((land, i) => dots(land, bright[i], z, size, shown))
    }

    const taken: Box[] = []
    /** Writes a name beside a point, unless another one is there already. */
    const write: Write = (text, px, py, o) => {
      if (o.alpha < 0.02 || py < -20 || py > height + 20) return
      const how = [`${o.bold ? 600 : 400} ${o.size ?? 12.5}px ${family}`, o.bold ? ink : mute, bg] as const
      const l = label(text, ...how)
      const w = l.width
      const left = o.centre ? px - w / 2 : px
      const box: Box = [left - 4, py - 10, left + w + 4, py + 10]
      if (!o.always && (box[0] < free.left || box[2] > free.right || taken.some((t) => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1]))) return
      taken.push(box)
      if (!l.image) {
        if (made >= FEW && !o.always) return void (waiting = true)
        made++
        l.image = draw(text, w, ...how)
      }
      pen.globalAlpha = o.alpha
      pen.drawImage(l.image, whole(left - HALO), whole(py - TALL / 2), l.image.width / density, l.image.height / density)
    }

    // Districts, then the chosen one over them, then their names.
    const named: { p: Place; px: number; py: number }[] = []
    if (near > 0.02) {
      const [gap, own, others] = [new Path2D(), new Path2D(), new Path2D()]
      const ring = (path: Path2D, px: number, py: number, radius: number) => {
        path.moveTo(px + radius, py)
        path.arc(px, py, radius, 0, 7)
      }
      for (const { p, x: a, y: c } of points) {
        if (p === chosen) continue
        const [px, py] = [across(a), down(c)]
        if (px < -20 || py < -20 || px > width + 20 || py > height + 20) continue
        const mine = p.province === province
        const radius = mine ? (p === over ? 4.5 : 3.2) : 1.8
        ring(gap, px, py, radius + 2.5)
        ring(mine ? own : others, px, py, radius)
        if (mine || !province) named.push({ p, px, py })
      }
      pen.globalAlpha = near
      pen.fillStyle = bg
      pen.fill(gap)
      pen.fillStyle = ink
      pen.fill(own)
      pen.globalAlpha = near * 0.5
      pen.fill(others)
    }
    if (onMap) mark(ink, taken, write)
    for (const { p, px, py } of named) write(p.name, px + 9, py, { alpha: near, bold: p === over })
    const seen = ramp(z, 95, 130) * (1 - (province ? 0.35 : 0))
    if (seen) for (const l of lands) {
      if (l.province === province || (within && !within.includes(l.province))) continue
      write(l.province, across(l.x), down(l.y), { alpha: seen, centre: true, bold: true, size: 13 })
    }
    pen.globalAlpha = 1
  }

  /** The chosen point, and its latitude and longitude as lines across the map. */
  function mark(ink: string, taken: Box[], write: Write) {
    const [px, py] = [across(markX.x), down(markY.x)]
    const come = still() ? 1 : ramp(born, 0.15, 0.9)
    const reach = 1 - (1 - come) ** 3
    pen.strokeStyle = ink
    pen.lineWidth = 1
    pen.globalAlpha = 0.34 * come
    const gap = 15
    pen.beginPath()
    pen.moveTo(px - gap, py); pen.lineTo(px - gap - (px - gap - free.left) * reach, py)
    pen.moveTo(px + gap, py); pen.lineTo(px + gap + (free.right - px - gap) * reach, py)
    pen.moveTo(px, py - gap); pen.lineTo(px, py - gap - (py - gap) * reach)
    pen.moveTo(px, py + gap); pen.lineTo(px, py + gap + (height - py - gap) * reach)
    pen.stroke()

    if (ping < 1.1 && !still()) {
      const t = ramp(ping, 0, 1.1)
      pen.globalAlpha = 0.7 * (1 - t)
      pen.lineWidth = 1.5
      pen.beginPath()
      pen.arc(px, py, 10 + 46 * (1 - (1 - t) ** 3), 0, 7)
      pen.stroke()
    }
    pen.globalAlpha = come
    pen.fillStyle = ink
    pen.beginPath()
    pen.arc(px, py, 5, 0, 7)
    pen.fill()
    pen.lineWidth = 1.5
    pen.beginPath()
    pen.arc(px, py, 10, 0, 7)
    pen.stroke()

    taken.push([px - 12, py - 12, px + 12, py + 12])
    const [lat, lon] = [markY.x, markX.x / FLAT]
    const inside = px > free.left && px < free.right && py > free.top && py < free.bottom
    if (inside) {
      if (chosen) write(chosen.name, px + 17, py - 13, { alpha: come, bold: true, size: 14, always: true })
      write(`${Math.abs(lat).toFixed(3)}°${lat < 0 ? 'S' : 'N'}`, free.left + 4, py - 11, { alpha: come, size: 12, always: true })
      write(`${Math.abs(lon).toFixed(3)}°${lon < 0 ? 'W' : 'E'}`, px + 8, free.top + 10, { alpha: come, size: 12, always: true })
    }
  }

  /* The mouse */
  function nearest(e: MouseEvent): Place | null {
    let [found, far]: [Place | null, number] = [null, Math.max(24, 0.24 * Math.exp(zoom.x))]
    const z = Math.exp(zoom.x)
    const [a, b] = [x.x + (e.offsetX - middle()[0]) / z, y.x - (e.offsetY - middle()[1]) / z]
    for (const at of points) {
      const d = Math.hypot(at.x - a, at.y - b) * z
      if (d < far) [found, far] = [at.p, d]
    }
    return found
  }
  function turn(e: WheelEvent) {
    if (e.ctrlKey) return // the whole window
    e.preventDefault()
    const z = Math.min(Math.log(2400), Math.max(home - 0.15, zoom.to - (e.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? e.deltaY : e.deltaY * 34) * 0.0022))
    // What is under the mouse stays there.
    const [dx, dy] = [e.offsetX - middle()[0], middle()[1] - e.offsetY]
    const by = Math.exp(-zoom.to) - Math.exp(-z)
    x.to += dx * by
    y.to += dy * by
    zoom.to = z
    away = true
    tip = null
    loop.wake()
  }
  let hand: { px: number; py: number; x: number; y: number; far: boolean } | null = null
  function press(e: PointerEvent) {
    if (e.button) return
    canvas.setPointerCapture(e.pointerId)
    hand = { px: e.offsetX, py: e.offsetY, x: x.x, y: y.x, far: false }
  }
  function move(e: PointerEvent) {
    if (hand) {
      const [dx, dy] = [e.offsetX - hand.px, e.offsetY - hand.py]
      if (!hand.far && Math.hypot(dx, dy) < 5) return
      hand.far = dragging = away = true
      tip = null
      x.set(hand.x - dx / Math.exp(zoom.x), true)
      y.set(hand.y + dy / Math.exp(zoom.x), true)
      return loop.wake()
    }
    const p = nearest(e)
    tip = p && { x: e.offsetX, y: e.offsetY, p }
    if (over === p) return
    over = p
    loop.wake()
  }
  function release(e: PointerEvent) {
    const moved = hand?.far
    const held = !!hand
    hand = null
    dragging = false
    if (held && !moved) onpick(nearest(e))
  }
  function leave() {
    over = tip = null
    loop.wake()
  }
  async function all() {
    onhome()
    await tick()
    look() // also when only the mouse had moved the map
  }
</script>

<!-- The lists beside it hold the same places, for the keyboard and for screen readers. -->
<div class="map" {@attach setUp}>
  <canvas bind:this={ground} aria-hidden="true"></canvas>
  <canvas class={['over', { dragging }]} bind:this={canvas} aria-hidden="true" onpointerdown={press} onpointermove={move} onpointerup={release}
    onpointercancel={() => { hand = null; dragging = false }} onpointerleave={leave}></canvas>
  <div class="room" bind:this={room}>
    {#if away}<button type="button" class="pill come" onclick={all}>ดูทั้งประเทศ</button>{/if}
  </div>
  {#if tip}
    <p class="tip" aria-hidden="true" style:transform="translate({tip.x}px, {tip.y}px) translate(-50%, -100%)"><b>{tip.p.name}</b> <span>{tip.p.province}</span></p>
  {/if}
</div>

<style>
  .map { position: absolute; inset: 0; overflow: hidden; }
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
  .over { cursor: pointer; touch-action: none; }
  .over.dragging { cursor: grabbing; }
  .room { position: absolute; inset: 16px var(--right) 16px var(--left); display: flex; align-items: flex-end; justify-content: center; pointer-events: none; }
  .pill { pointer-events: auto; background: var(--panel); box-shadow: var(--shadow); }
  .tip {
    position: absolute; top: -14px; left: 0; padding: 5px 11px; border-radius: 9px; pointer-events: none; white-space: nowrap;
    background: var(--ink); color: var(--panel); font-size: 13px;
  }
  .tip b { font-weight: 600; }
  .tip span { opacity: 0.7; }
</style>
