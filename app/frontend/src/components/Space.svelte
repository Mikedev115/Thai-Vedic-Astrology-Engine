<script module lang="ts">
  import { app } from '../lib/app.svelte'
  import { Space, signColour, type View } from '../lib/space/space'

  // Its programs and pictures take long to make and to throw away, so the canvas is made once and rests while nobody looks.
  let kept: { canvas: HTMLCanvasElement; space: Space } | undefined
  function scene() {
    if (kept) return kept
    const canvas = document.createElement('canvas')
    canvas.tabIndex = 0
    canvas.setAttribute('aria-label', 'ท้องฟ้าสามมิติ ใช้ลูกศรเพื่อหมุน และเครื่องหมายบวกหรือลบเพื่อซูม')
    return (kept = { canvas, space: new Space(canvas, (b) => (app.selected = b)) })
  }
</script>

<script lang="ts">
  // The planets about the Sun, and where the Earth sees them. It lies over the dial and keeps its choice of planet.
  import { fade } from 'svelte/transition'
  import { still } from '../lib/motion'
  import type { Spot } from '../lib/path'
  import { KM, WORLDS, apart, aroundSun, heavens, isReal, speed, type World } from '../lib/space/astro'
  import { Almanac, PACES, Way, paceOf } from '../lib/space/pace'
  import { degrees } from '../lib/text'
  import { PLANETS, type Body } from '../lib/types'
  import Pick from './Pick.svelte'

  let { ms, spots, lagna, chart = '' }: {
    ms: number; spots: Spot[]; lagna: number | null
    /** Which chart the spots belong to. */
    chart?: string
  } = $props()

  let view = $state<View>('side')
  /** Suriyayat is what the charts use. The real sky, by Lahiri, is there to compare. */
  let source = $state<'real' | 'chart'>('chart')
  const views: { value: View; text: string; note: string }[] = [
    { value: 'top', text: 'จากบน', note: 'มองลงมาเหมือนผังสองมิติ' },
    { value: 'side', text: 'เฉียง', note: 'ดวงอาทิตย์อยู่ตรงกลาง' },
    { value: 'home', text: 'ยึดโลก', note: 'โลกอยู่ตรงกลาง หมุนดูได้รอบ' },
    { value: 'earth', text: 'จากโลก', note: 'ยืนบนโลกแล้วมองออกไป' },
    { value: 'near', text: 'ใกล้ดาว', note: 'เข้าไปใกล้ดาวที่เลือก' },
  ]
  const sources: { value: 'real' | 'chart'; text: string; note: string }[] = [
    { value: 'chart', text: 'สุริยยาตร์', note: 'ตามผังดวง' }, { value: 'real', text: 'ลาหิรี', note: 'ท้องฟ้าจริงตามดาราศาสตร์' },
  ]

  const bodies = $derived<Body[]>(lagna === null ? PLANETS : ['Lagna', ...PLANETS])
  const real = $derived(heavens(ms))
  const chosen = $derived(app.selected && bodies.includes(app.selected) ? app.selected : null)
  /** Where a body is drawn, for the angles between them. */
  function at(body: Body) {
    const chart = spots.find((s) => s.body === body)
    if (source === 'real' && isReal(body)) return real[body]
    return chart && { lon: chart.longitude, lat: 0 }
  }
  function angle(body: Body) {
    const [a, b] = [chosen && at(chosen), at(body)]
    return a && b ? `${Math.round(apart(a, b))}°` : ''
  }
  const signOf = (lon: number) => app.names.signs[Math.floor(lon / 30) % 12]
  const inSign = (lon: number) => `${signOf(lon)} ${degrees(lon % 30)}`

  const NOTE: Partial<Record<Body, string>> = {
    Rahu: 'ไม่ใช่ดวงดาว เป็นจุดที่วงโคจรของดวงจันทร์ตัดกับทางเดินของดวงอาทิตย์ ซึ่งเป็นที่เกิดอุปราคา',
    Ketu: 'ไม่ใช่ดวงดาว เกตุไทยเป็นจุดที่คำนวณตามสุริยยาตร์ จึงไม่มีตำแหน่งจริงบนท้องฟ้า',
    Lagna: 'จุดของจักรราศีที่กำลังขึ้นขอบฟ้าทิศตะวันออก ณ เวลาและสถานที่เกิด',
  }
  const ways = new Map(WORLDS.map((w) => [w, new Way(w)]))
  const isWorld = (b: Body): b is World => WORLDS.includes(b as World)
  /** What a planet does next. It is enough to look once a day. */
  const day = $derived(Math.floor(ms / 86_400_000))
  const noon = $derived((day + 0.5) * 86_400_000)
  let answers = $state(0)
  const almanac = new Almanac(() => answers++)
  $effect(() => almanac.want(noon, 1200))
  const next = $derived.by(() => {
    void answers
    if (!chosen || !isWorld(chosen)) return null
    return source === 'real' ? ways.get(chosen)!.next(noon) : almanac.next(chosen, noon)
  })
  const million = (au: number) => `${((au * KM) / 1e6).toLocaleString('en', { maximumFractionDigits: 1 })} ล้าน กม.`
  const pace = $derived.by(() => {
    void answers
    if (!chosen || !isWorld(chosen)) return null
    const now = source === 'real' ? paceOf(chosen, speed(chosen, ms)) : almanac.at(chosen, noon)?.pace
    return now ? PACES[now] : null
  })
  const rgb = (c: readonly number[]) => `rgb(${c.map((x) => Math.round(x * 255)).join(' ')})`

  const card = $derived.by(() => {
    if (!chosen) return null
    const chart = spots.find((s) => s.body === chosen)
    const rows: [string, string][] = []
    if (isReal(chosen)) {
      const x = real[chosen]
      if (chart) rows.push(['สุริยยาตร์', inSign(chart.longitude)])
      rows.push(['ลาหิรี', inSign(x.lon)])
      if (chosen !== 'Rahu') {
        const km = x.au * KM, seconds = km / 299_792.458
        rows.push(['ห่างจากโลก', km < 1e6 ? `${Math.round(km).toLocaleString('en')} กม.` : million(x.au)])
        if (isWorld(chosen)) rows.push(['ห่างจากดวงอาทิตย์', million(aroundSun(chosen, ms).au)])
        rows.push(['แสงเดินทาง', seconds < 90 ? `${seconds.toFixed(1)} วินาที` : seconds < 5400 ? `${Math.round(seconds / 60)} นาที` : `${(seconds / 3600).toFixed(1)} ชั่วโมง`])
        if (next) rows.push(['ต่อไป', `${PACES[next.pace].text} ใน ${next.days} วัน`])
      }
    } else if (chart) rows.push([chosen === 'Lagna' ? 'ลัคนา' : 'สุริยยาตร์', inSign(chart.longitude)])
    return { name: app.names.bodies[chosen], rows, note: NOTE[chosen] }
  })

  let space = $state.raw<Space>()
  let works = $state(true)
  const nodes: Partial<Record<Body, HTMLElement>> = $state({})
  const signs: HTMLElement[] = $state([])
  let earth = $state<HTMLElement | null>(null)

  function set(sky: HTMLElement) {
    const { canvas, space: made } = scene()
    sky.append(canvas)
    canvas.addEventListener('keydown', key)
    works = made.works
    space = made
    return () => {
      canvas.removeEventListener('keydown', key)
      made.rest()
      canvas.remove()
    }
  }
  $effect(() => space?.labels(new Map(bodies.flatMap((b) => (nodes[b] ? [[b, nodes[b]!] as const] : []))), signs, earth))
  $effect(() => {
    void answers
    space?.show({ ms, spots, chart, real: source === 'real', almanac, selected: chosen, lagna, view })
  })

  function key(e: KeyboardEvent) {
    const by = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] }[e.key]
    if (by) space?.turn(by[0], by[1])
    else if (e.key === '+' || e.key === '=') space?.zoom(0.85)
    else if (e.key === '-') space?.zoom(1.18)
    else return
    e.preventDefault()
    e.stopPropagation()
  }
</script>

<div class="space night" out:fade|global={{ duration: still() ? 0 : 250 }}>
  <div class="sky" {@attach set}></div>

  {#if works}
    <div class="signs" aria-hidden="true">
      {#each app.names.signs as sign, i (sign)}<span bind:this={signs[i]} style:color={signColour(i)}><i>{String.fromCodePoint(0x2648 + i)}&#xFE0E;</i>{sign}</span>{/each}
    </div>
    <div class={['marks', { picked: chosen }]}>
      {#each bodies as b (b)}
        <button type="button" class={{ on: chosen === b, lagna: b === 'Lagna' }} bind:this={nodes[b]} aria-pressed={chosen === b} data-world={b}
          aria-label={app.names.bodies[b]} onclick={() => (app.selected = chosen === b ? null : b)}>
          <b>{app.names.numerals[b]}</b><span>{chosen && chosen !== b ? angle(b) : app.names.bodies[b]}</span>
        </button>
      {/each}
      <span class="earth" bind:this={earth}>โลก</span>
    </div>
    <div class={['card small', { low: lagna !== null }]}>
      {#if card}
        <h2>{card.name}{#if pace}<span class="pace" style:color={rgb(pace.ink)} data-pace>{pace.text}<i>{pace.note}</i></span>{/if}</h2>
        <dl>{#each card.rows as [name, value] (name)}<dt class="mute">{name}</dt><dd class="tab">{value}</dd>{/each}</dl>
        {#if card.note}<p class="mute">{card.note}</p>{/if}
      {:else}
        <p class="mute">ลากเพื่อหมุน เลื่อนล้อเมาส์เพื่อซูม กดดาวเพื่อดูมุมและทางเดินบนจักรราศี</p>
        <p class="mute">{view === 'home' ? 'โลกอยู่ตรงกลาง ดาวอยู่ในทิศที่เห็นจากโลก ขนาดและระยะย่อให้พอเห็น' : 'ดาวโคจรรอบดวงอาทิตย์ตามจริง ขนาดและระยะย่อให้พอเห็น ขีดบนจักรราศีคือตำแหน่งที่เห็นจากโลก'}</p>
      {/if}
      <ul class="paces" aria-label="สีของเส้นโคจร ตามการเดินที่เห็นจากโลก">
        {#each Object.values(PACES) as p (p.text)}<li><i style:background={rgb(p.ink)}></i>{p.text}</li>{/each}
      </ul>
    </div>
  {:else}
    <p class="none broken">เครื่องนี้แสดงภาพสามมิติไม่ได้ เพราะเบราว์เซอร์ไม่มี WebGL 2</p>
  {/if}
  <div class={['tools', { low: lagna !== null }]}>
    {#if works}
      <Pick label="มุมมอง" options={views} bind:value={view} />
      <Pick label="ตำแหน่งดาว" options={sources} bind:value={source} />
    {/if}
  </div>
</div>

<style>
  .space { position: absolute; z-index: 1; inset: 0; overflow: hidden; background: #000; animation: appear 0.5s var(--out); }
  @keyframes appear { from { opacity: 0; } }
  .sky { height: 100%; }
  .sky :global(canvas) { display: block; width: 100%; height: 100%; cursor: grab; touch-action: none; }
  .sky :global(canvas:active) { cursor: grabbing; }
  .sky :global(canvas:focus-visible) { outline-offset: -3px; }

  .signs, .marks { position: absolute; inset: 0; pointer-events: none; }
  .signs span { position: absolute; top: 0; left: 0; font-size: 17px; font-weight: 700; white-space: nowrap; text-shadow: 0 0 8px #000, 0 0 3px #000, 0 0 2px #000; }
  .signs i { margin-right: 5px; font: 400 20px 'Segoe UI Symbol', sans-serif; }
  .signs :global(.on) { padding: 0 8px; border-radius: 8px; background: rgb(40 40 46 / 0.85); }
  .marks button {
    position: absolute; top: 0; left: 0; display: flex; align-items: center; gap: 5px; padding: 1px 6px; border-radius: 8px;
    white-space: nowrap; pointer-events: auto; text-shadow: 0 0 6px #000, 0 0 2px #000; transition: opacity 0.2s, background 0.15s;
  }
  .marks b { font-size: 24px; line-height: 26px; font-weight: 700; }
  .marks span { font-size: 12.5px; font-variant-numeric: tabular-nums; }
  .marks button:hover, .marks .on { background: rgb(40 40 46 / 0.8); }
  .marks .lagna b { font-size: 20px; color: var(--lagna); }

  .marks .earth { position: absolute; top: 0; left: 0; color: rgb(150 190 255); text-shadow: 0 0 6px #000, 0 0 2px #000; }

  /* Over the time of the sky; for a birth nothing is under it. */
  .tools { position: absolute; z-index: 1100; inset: auto 16px 162px; display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; pointer-events: none; }
  .tools > :global(*) { pointer-events: auto; }
  .tools.low { bottom: 14px; }
  .card { position: absolute; z-index: 1100; left: 16px; bottom: 206px; width: 250px; padding: 10px 14px; border-radius: 14px; background: rgb(22 22 24 / 0.86); pointer-events: none; }
  .card.low { bottom: 58px; }
  .card h2 { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; margin-bottom: 4px; }
  .pace { font-size: 13.5px; white-space: nowrap; }
  .pace i { margin-left: 5px; font-size: 11.5px; font-style: normal; font-weight: 400; opacity: 0.8; }
  .paces { display: flex; flex-wrap: wrap; gap: 2px 12px; margin: 8px 0 0; padding: 7px 0 0; border-top: 1px solid rgb(255 255 255 / 0.12); list-style: none; }
  .paces li { display: flex; align-items: center; gap: 5px; }
  .paces i { width: 14px; height: 3px; border-radius: 2px; }
  .card dl { display: grid; grid-template-columns: auto 1fr; gap: 2px 12px; }
  .card dd { text-align: end; }
  .card p + p, .card dl + p { margin-top: 6px; }
  .broken { position: absolute; inset: 76px 16px auto; }
  @container stage (max-width: 700px) { .card { width: 210px; } }
  /* Two rows for the time. */
  @container stage (max-width: 520px) { .tools { bottom: 164px; } .card { bottom: 208px; } .card.low { bottom: 58px; } }
  @media (prefers-reduced-motion: reduce) { .space { animation: none; } }
</style>
