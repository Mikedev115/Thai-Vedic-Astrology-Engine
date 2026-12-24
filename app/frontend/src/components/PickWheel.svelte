<script lang="ts">
  import { arabic } from '../lib/birth'
  import { Loop, Spring } from '../lib/motion'

  // A number on a wheel: turn it with the mouse wheel, drag it, click a number,
  // press the arrow keys, or type digits.
  let { label, value, min = 0, count, text = String, loop = true, width = 1, digits = (n: number) => n, onchange }: {
    label: string; value: number; min?: number; count: number; text?: (n: number) => string; loop?: boolean; width?: number
    /** What typed digits mean, NaN for nothing yet. */
    digits?: (n: number) => number
    onchange: (n: number) => void
  } = $props()

  const HEIGHT = 30
  const ROWS = 7 // five are seen
  const mod = (i: number) => ((i % count) + count) % count
  const limit = (i: number) => (loop ? i : Math.max(0, Math.min(count - 1, i)))

  // svelte-ignore state_referenced_locally
  const place = new Spring(value - min, 17)
  let at = $state(place.x)
  let typed = $state('')
  let timer: ReturnType<typeof setTimeout> | undefined
  const turning = new Loop((dt) => {
    const more = place.step(dt)
    at = place.x
    return more
  })
  const rows = $derived.by(() => {
    const middle = Math.round(at)
    return Array.from({ length: ROWS }, (_, k) => {
      const i = middle + k - 3
      const off = i - at
      return { i, off, text: loop || (i >= 0 && i < count) ? text(mod(i) + min) : '' }
    })
  })

  /** The wheel stands at the value, also when its owner did not take the number it was turned to. */
  function settle() {
    const [i, all] = [value - min, count]
    if (hand) return // it follows the hand
    if (i >= 0 && i < all && mod(Math.round(place.to)) !== i) {
      const now = Math.round(place.to)
      place.to = loop ? now + ((((i - mod(now)) % count) + count * 1.5) % count) - count / 2 : i
    }
    if (!loop || Math.abs(place.to - place.x) < count) turning.wake()
  }
  $effect(settle)
  $effect(() => () => turning.stop())

  function go(i: number) {
    place.to = limit(Math.round(i))
    turning.wake()
    const n = mod(place.to) + min
    if (n === value) return
    onchange(n)
    settle()
  }

  let turned = 0
  function wheel(node: HTMLElement) {
    const turn = (e: WheelEvent) => {
      if (e.ctrlKey) return
      e.preventDefault()
      turned += e.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? e.deltaY : e.deltaY * 34
      const steps = Math.trunc(turned / 50)
      if (!steps) return
      turned -= steps * 50
      go(place.to + (Math.abs(e.deltaY) >= 100 ? Math.sign(steps) * Math.max(1, Math.abs(steps) - 1) : steps)) // a notch is one number
    }
    node.addEventListener('wheel', turn, { passive: false })
    return () => node.removeEventListener('wheel', turn)
  }

  let hand: { y: number; from: number; far: number; last: number; at: number; speed: number } | null = null
  function down(e: PointerEvent & { currentTarget: HTMLElement }) {
    e.currentTarget.setPointerCapture(e.pointerId)
    hand = { y: e.clientY, from: place.x, far: 0, last: e.clientY, at: e.timeStamp, speed: 0 }
  }
  function drag(e: PointerEvent) {
    if (!hand) return
    hand.far = Math.max(hand.far, Math.abs(e.clientY - hand.y))
    hand.speed = (hand.last - e.clientY) / Math.max(1, e.timeStamp - hand.at)
    hand.last = e.clientY
    hand.at = e.timeStamp
    if (hand.far > 3) {
      place.set(limit(hand.from + (hand.y - e.clientY) / HEIGHT), true)
      at = place.x
    }
  }
  function up(e: PointerEvent & { currentTarget: HTMLElement }) {
    if (!hand) return
    const { far, speed } = hand
    hand = null
    if (far > 3) go(place.x + speed * 7)
    else go(Math.round(place.x) + Math.round((e.clientY - e.currentTarget.getBoundingClientRect().top - e.currentTarget.clientHeight / 2) / HEIGHT))
  }

  function cancel() {
    hand = null
    go(place.x)
  }

  function key(e: KeyboardEvent) {
    if (e.ctrlKey || e.altKey || e.metaKey) return
    const by = { ArrowUp: -1, ArrowDown: 1, PageUp: -10, PageDown: 10 }[e.key]
    if (by) {
      e.preventDefault()
      return go(place.to + by)
    }
    // A Thai layout has letters on the number keys, so the place of the key counts too.
    const digit = /^[0-9๐-๙]$/.test(e.key) ? arabic(e.key) : /^(?:Digit|Numpad)(\d)$/.exec(e.code)?.[1]
    if (digit === undefined) return
    e.preventDefault()
    typed += digit
    clearTimeout(timer)
    timer = setTimeout(() => (typed = ''), 1500)
    const i = digits(Number(typed)) - min
    if (!(i >= 0 && i < count)) return
    if (typed.length >= String(count + min - 1).length) typed = ''
    const now = Math.round(place.to)
    go(loop ? now + ((((i - mod(now)) % count) + count * 1.5) % count) - count / 2 : i)
  }
</script>

<div class="wheel" style:flex-grow={width} role="spinbutton" tabindex="0" aria-label={label} aria-valuenow={value} aria-valuetext={text(value)}
  aria-valuemin={min} aria-valuemax={min + count - 1} {@attach wheel}
  onpointerdown={down} onpointermove={drag} onpointerup={up} onpointercancel={cancel} onkeydown={key} onblur={() => (typed = '')}>
  {#each rows as r, k (k)}
    <span class={{ hide: typed && Math.abs(r.off) < 0.5 }} style:transform="translateY({(r.off * HEIGHT).toFixed(1)}px)" style:opacity={Math.max(0, 1 - Math.abs(r.off) * 0.34).toFixed(2)}>{r.text}</span>
  {/each}
  {#if typed}<b>{typed}</b>{/if}
</div>

<style>
  .wheel { position: relative; flex: 1 1 0; overflow: hidden; border-radius: 8px; cursor: ns-resize; touch-action: none; user-select: none; }
  .wheel:focus-visible { outline-offset: -3px; }
  span, b { position: absolute; inset: calc(50% - 15px) 0 auto; line-height: 30px; text-align: center; white-space: nowrap; font-variant-numeric: tabular-nums; }
  span { will-change: transform; }
  .hide { visibility: hidden; }
</style>
