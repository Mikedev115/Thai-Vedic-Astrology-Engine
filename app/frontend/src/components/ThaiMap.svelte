<script lang="ts">
  import { Loop, Spring } from '../lib/motion'
  import type { Place } from '../lib/types'

  // Every district is a dot, and together they are the map. A click picks the nearest one.
  let { places, province, chosen, within, onpick }: {
    places: Place[]; province: string; chosen: Place | null
    /** The provinces of the region, or null for all. */
    within: string[] | null
    onpick: (p: Place | null) => void
  } = $props()

  const FLAT = 0.972 // a degree of longitude is that much shorter in the middle of Thailand
  let canvas: HTMLCanvasElement
  let pen: CanvasRenderingContext2D
  let [width, height] = [0, 0]
  let over = ''
  let started = false
  const [x, y, zoom] = [new Spring(0, 8), new Spring(0, 8), new Spring(1, 8)]
  const loop = new Loop((dt) => {
    const more = [x.step(dt), y.step(dt), zoom.step(dt)].includes(true)
    paint()
    return more
  })
  const across = (p: Place) => width / 2 + (p.lon * FLAT - x.x) * zoom.x
  const down = (p: Place) => height / 2 - (p.lat - y.x) * zoom.x

  function setUp(node: HTMLCanvasElement) {
    canvas = node
    pen = node.getContext('2d')!
    const size = new ResizeObserver(() => {
      const d = devicePixelRatio || 1
      width = node.clientWidth
      height = node.clientHeight
      node.width = Math.round(width * d)
      node.height = Math.round(height * d)
      pen.setTransform(d, 0, 0, d, 0, 0)
      look(!started)
      started = true
    })
    size.observe(node)
    return () => {
      size.disconnect()
      loop.stop()
    }
  }

  /** Moves until the province, the region or the country fills the picture. */
  function look(now = false) {
    const seen = places.filter((p) => (province ? p.province === province : !within || within.includes(p.province)))
    if (!width || !seen.length) return
    const lons = seen.map((p) => p.lon * FLAT), lats = seen.map((p) => p.lat)
    const [left, right, low, high] = [Math.min(...lons), Math.max(...lons), Math.min(...lats), Math.max(...lats)]
    x.set((left + right) / 2, now)
    y.set((low + high) / 2, now)
    zoom.set(Math.min(width / (right - left + 0.7), height / (high - low + 0.7)), now)
    loop.wake()
  }
  $effect(() => {
    void [places, province, within, chosen]
    look()
  })

  function paint() {
    if (!width) return
    const colour = getComputedStyle(canvas)
    const [ink, mute, edge] = ['ink', 'mute', 'edge'].map((c) => colour.getPropertyValue(`--${c}`))
    const r = Math.min(4, 1.1 + zoom.x / 70)
    pen.clearRect(0, 0, width, height)
    const dot = (p: Place, size: number, fill: string, alpha = 1) => {
      const [a, b] = [across(p), down(p)]
      if (a < -8 || b < -8 || a > width + 8 || b > height + 8) return
      pen.globalAlpha = alpha
      pen.fillStyle = fill
      pen.beginPath()
      pen.arc(a, b, size, 0, 7)
      pen.fill()
    }
    for (const p of places) if (p.province !== province) dot(p, r * 0.8, over === p.province ? mute : edge, !within || within.includes(p.province) ? 1 : 0.35)
    for (const p of places) if (p.province === province) dot(p, r + 0.5, ink)
    if (chosen) {
      dot(chosen, r + 2.6, ink)
      pen.strokeStyle = ink
      pen.lineWidth = 1.4
      pen.beginPath()
      pen.arc(across(chosen), down(chosen), r + 6.5, 0, 7)
      pen.stroke()
    }
    pen.globalAlpha = 1
  }

  function nearest(e: MouseEvent): Place | null {
    let [found, far]: [Place | null, number] = [null, 26]
    for (const p of places) {
      const d = Math.hypot(across(p) - e.offsetX, down(p) - e.offsetY)
      if (d < far) [found, far] = [p, d]
    }
    return found
  }
  function hover(e: PointerEvent) {
    const p = nearest(e)
    canvas.title = p ? `${p.name} ${p.province}` : ''
    if (over === (p?.province ?? '')) return
    over = p?.province ?? ''
    loop.wake()
  }
</script>

<!-- The lists beside it hold the same places, for the keyboard and for screen readers. -->
<canvas {@attach setUp} aria-hidden="true" onpointermove={hover} onpointerleave={() => { over = ''; loop.wake() }} onclick={(e) => onpick(nearest(e))}></canvas>

<style>
  canvas { width: 100%; height: 100%; cursor: pointer; }
</style>
