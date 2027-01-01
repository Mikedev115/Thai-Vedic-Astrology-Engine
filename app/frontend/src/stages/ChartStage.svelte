<script lang="ts">
  import { app, divisions, type Leaf } from '../lib/app.svelte'
  import { Dial } from '../lib/dial'
  import { zodiac } from '../lib/geometry'
  import { Ruler } from '../lib/ruler'
  import { TAKSA_GRID } from '../lib/taksa'
  import { eventText } from '../lib/text'
  import { theme } from '../lib/theme.svelte'
  import { clockAt, longDate, offsetText, shortDate, time, type Unit } from '../lib/time'
  import BodyCard, { CARD, type Spot } from '../components/BodyCard.svelte'
  import DateWheels from '../components/DateWheels.svelte'
  import Icon from '../components/Icon.svelte'
  import Popover from '../components/Popover.svelte'
  import Problem from '../components/Problem.svelte'
  import Segmented from '../components/Segmented.svelte'
  import Wheel from '../components/Wheel.svelte'
  import TaksaStage from './TaksaStage.svelte'

  // One dial for the sky and for a birth. It stays while the menu changes, so the
  // planets glide from one to the other. Under it is what moves it: the time, or the choice of a wheel.
  const { sky } = app

  const chart = $derived(app.view?.chart)
  const birth = $derived(chart?.birth)
  const natal = $derived(app.screen === 'natal')
  const inSky = $derived(app.screen === 'sky')
  const leaves: { value: Leaf; text: string }[] = [...divisions, { value: 'taksa', text: 'ทักษา' }]
  // Its code and its stars are read when they are first wanted.
  let Space = $state.raw<typeof import('../components/Space.svelte').default>()
  let spaceError = $state('')
  async function fetchSpace() {
    if (Space) return
    spaceError = ''
    try {
      Space = (await import('../components/Space.svelte')).default
    } catch {
      spaceError = 'เปิดภาพสามมิติไม่สำเร็จ'
    }
  }
  $effect(() => { if (app.inSpace) void fetchSpace() })

  /** The sky in three dimensions: that of the birth, or of the moment on the timeline. */
  const space = $derived.by(() => {
    if (!app.inSpace) return null
    if (inSky) return { ms: sky.t, spots: sky.spots, lagna: null, key: 'sky' }
    if (!chart) return null
    const spots = chart.d1.placements.map((p) => ({ body: p.body, longitude: zodiac(p), sign: p.sign, degreeInSign: p.degreeInSign }))
    return { ms: Date.parse(chart.moment), spots, lagna: spots.find((s) => s.body === 'Lagna')?.longitude ?? null, key: chart.moment }
  })
  const units: { value: Unit; text: string }[] = [{ value: 'day', text: 'วัน' }, { value: 'month', text: 'เดือน' }, { value: 'year', text: 'ปี' }]

  let dial = $state.raw<Dial>()
  function setDial(node: SVGSVGElement) {
    dial = new Dial(node, app.names, (b) => (app.selected = b))
    return () => dial?.stop()
  }
  // Another look gives the dial more or less room. It glides there from where it is now.
  $effect.pre(() => {
    void app.look
    dial?.hold()
  })
  $effect(() => {
    if (!dial || !(natal || inSky)) return
    const mine = natal ? chart : app.companion ? chart : null
    dial.show({
      chart: mine ? mine[natal ? app.division : 'd1'] : null, d9: mine?.d9 ?? null, sky: natal ? null : sky.spots, full: app.full, selected: app.selected,
    })
  })

  let box = $state({ width: 0, height: 0, top: 0 })
  function setBox(node: HTMLElement) {
    const size = new ResizeObserver(() => (box = { width: node.clientWidth, height: node.clientHeight, top: node.offsetTop }))
    size.observe(node)
    return () => size.disconnect()
  }
  const carded = $derived(natal && !!chart && !app.inTaksa && !app.inSpace && !app.inDetail && app.selected)
  /** Where the chosen body stands; null without a card. */
  let spot = $state.raw<Spot | null>(null)
  $effect(() => {
    void [chart, app.division, app.full] // after the dial was told of them, just above
    if (!dial || !carded) return void (spot = null)
    const { x, y } = dial.spot(carded)
    const [w, h] = app.full ? [1036, 900] : [783, 680]
    const unit = Math.min(Math.min(box.width, w) / 1280, Math.min(box.height, h) / 1112)
    const rim = 590 * unit
    // The dial makes way for the card, as far as the stage has room for both.
    const lacks = rim + CARD - box.width / 2
    const by = lacks > 0 && 2 * rim + CARD <= box.width ? lacks : 0
    spot = { x: x * unit, y: box.top + box.height / 2 + y * unit, rim, aside: x >= 0 ? -by : by }
  })

  let ruler = $state.raw<Ruler>()
  function setRuler(node: HTMLCanvasElement) {
    ruler = new Ruler(node, sky, app.names, (e) => `${eventText(e, app.names)} ${shortDate(clockAt(e.time, sky.zone))}`)
    return () => ruler?.stop()
  }
  $effect(() => {
    void [sky.t, sky.zone, sky.knows(sky.t, sky.t), theme.current, app.inSpace]
    if (inSky) ruler?.show(app.moon)
  })
  // Years that arrive later.
  $effect(() => {
    void sky.events(sky.t - 200 * 86_400_000, sky.t + 200 * 86_400_000).length
    if (inSky) ruler?.show(app.moon)
  })

  const clock = $derived(sky.clock)

  function rulerKey(e: KeyboardEvent) {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (!by) return
    e.preventDefault()
    e.stopPropagation()
    sky.step(by)
  }
</script>

{#if space}
  {#if Space}<Space ms={space.ms} spots={space.spots} lagna={space.lagna} chart={space.key} />
  {:else if spaceError}<div class="message"><Problem text={spaceError} retry={fetchSpace} /></div>
  {:else}<p class="message mute" role="status">กำลังเปิดอวกาศ…</p>{/if}
{/if}

{#if natal && birth && !app.saved}
  <div class={['unsaved', { apart: app.inTaksa }]}>
    <div class="row">
      <button type="button" class="pill main" disabled={app.saving || app.natal.busy} onclick={() => app.save(false)} data-save>{app.saving ? 'กำลังบันทึก…' : app.stored ? 'บันทึกการแก้ไข' : 'บันทึก'}</button>
      {#if app.stored}<button type="button" class="pill" disabled={app.saving || app.natal.busy} onclick={() => app.save(true)}>บันทึกเป็นดวงใหม่</button>{/if}
    </div>
    {#if !app.trouble}<Problem text={app.saveError} />{/if}
  </div>
{/if}

{#if natal && !birth}
  <div class="message">
    {#if app.lost}
      <Problem text={app.natal.error} retry={() => app.open(app.lost!)} />
      <button type="button" class="pill" onclick={() => app.edit(app.lost!)}>แก้ไขข้อมูลเกิด</button>
    {:else}
      <p class="mute">{app.natal.busy ? 'กำลังเปิดดวง…' : 'ยังไม่ได้เลือกดวง เลือกจากคลังดวง หรือกดดวงใหม่'}</p>
      {#if !app.natal.busy}<button type="button" class="pill main" onclick={() => app.startNew()}>ดวงใหม่</button>{/if}
    {/if}
  </div>
{/if}

{#if app.inTaksa}<TaksaStage />{/if}
<div class={['dial', { full: app.full, away: (natal && !birth) || !!space }]} hidden={app.inTaksa} aria-busy={app.natal.busy} style:translate="{spot?.aside ?? 0}px" {@attach setBox}>
  <svg viewBox="-640 -556 1280 1112" role="group" {@attach setDial}
    aria-label={natal ? 'จักรราศีของดวงกำเนิด' : app.companion ? 'จักรราศี วงในคือดวงกำเนิด วงนอกคือดาวจร' : 'จักรราศีของดาวจร'}></svg>
</div>

{#if carded && spot && app.view}<BodyCard view={app.view} body={carded} {spot} />{/if}

{#snippet when()}
  <Popover kind="when" align="middle" title="เลือกวันและเวลา">
    {#snippet button()}
      <b data-shown><span class="long">{longDate(clock)}</span><span class="short">{shortDate(clock)}</span><Icon name="down" /></b>
      <span class="mute small tab"><span data-time>{time(clock)}</span> {sky.zone}<span class="long">{' '}({offsetText(sky.goal, sky.zone)})</span></span>
    {/snippet}
    {#snippet children()}
      <div class="date"><DateWheels label="วันเวลาของดาวจร" withTime value={clock} onchange={(c) => sky.pick(c)} /></div>
    {/snippet}
  </Popover>
{/snippet}

<div class="dock time" hidden={!inSky}>
  <div class="controls">
    <div>
      <button type="button" class="tool" aria-label="ย้อน" title="ย้อน (←)" disabled={!sky.canStep(-1)} onclick={() => sky.step(-1)} data-step="back"><Icon name="back" /></button>
      <button type="button" class="tool" aria-label={sky.playing ? 'หยุด' : 'เล่น'} title="{sky.playing ? 'หยุด' : 'เล่น'} (Space)" onclick={() => sky.play()} data-play><Icon name={sky.playing ? 'pause' : 'play'} /></button>
      <button type="button" class="tool" aria-label="ถัดไป" title="ถัดไป (→)" disabled={!sky.canStep(1)} onclick={() => sky.step(1)} data-step="next"><Icon name="next" /></button>
    </div>
    {@render when()}
    <div>
      <Segmented label="เลื่อนทีละ" options={units} bind:value={sky.unit} />
      <button type="button" class="pill now" aria-label="ตอนนี้" title="กลับมาที่เวลาปัจจุบัน" disabled={sky.live} onclick={() => sky.now()}><Icon name="clock" /><span>ตอนนี้</span></button>
    </div>
  </div>
  <canvas {@attach setRuler} tabindex="0" role="slider" aria-label="เลื่อนเวลา" aria-valuenow={Math.round(sky.goal / 86_400_000)} aria-valuetext={longDate(clock)} onkeydown={rulerKey}></canvas>
</div>

<!-- The full look is of the chart itself, so nothing is chosen there. From Taksa there is always a way back. -->
{#if natal && chart && (app.inTaksa || app.look === 'small')}
  <div class="dock thumbs" role="group" aria-label="เลือกผัง">
    {#each leaves as l (l.value)}
      <button type="button" aria-pressed={app.leaf === l.value} onclick={() => (app.leaf = l.value)} data-division={l.value}>
        {#if l.value === 'taksa'}
          <svg class="table" viewBox="0 0 300 300" aria-hidden="true">
            {#each TAKSA_GRID as body, i (i)}
              {#if body}<g transform="translate({64 + (i % 3) * 86} {64 + Math.floor(i / 3) * 86})"><rect x="-40" y="-40" width="80" height="80" rx="14" /><text y="2">{app.names.numerals[body]}</text></g>{/if}
            {/each}
          </svg>
        {:else}<Wheel name={l.text} placements={chart[l.value].placements} />{/if}
        <span>{l.text}</span>
      </button>
    {/each}
  </div>
{/if}

<style>
  .unsaved { position: absolute; z-index: 3; top: 60px; left: 18px; display: grid; gap: 10px; max-width: 460px; }
  .unsaved.apart { position: static; flex: none; margin: 0 18px; }
  .message { position: absolute; z-index: 1; inset: 76px 18px auto; display: flex; flex-direction: column; align-items: flex-start; gap: 12px; max-width: 460px; }

  .dial { position: relative; flex: 1; min-height: 0; transition: opacity 0.25s, translate 0.32s var(--out); }
  .away { opacity: 0; visibility: hidden; }
  .dial svg { position: absolute; inset: 0; display: block; width: 100%; height: 100%; max-width: 783px; max-height: 680px; margin: auto; overflow: visible; user-select: none; }
  .dial.full svg { max-width: 1036px; max-height: 900px; }
  .dial svg :global {
    text { text-anchor: middle; dominant-baseline: central; fill: var(--ink); }
    .line { fill: none; stroke: var(--line); stroke-width: 1.3; vector-effect: non-scaling-stroke; }
    .tick { fill: none; stroke: var(--edge); stroke-width: 1; vector-effect: non-scaling-stroke; }
    .strong { fill: none; stroke: var(--ink); stroke-width: 1.6; vector-effect: non-scaling-stroke; }
    .quiet { fill: var(--mute); }
    .fade { transition: opacity 0.35s; }
    .poison path { fill: var(--ink); opacity: 0.13; transition: opacity 0.25s; }
    .poison.on path { opacity: 1; }
    .poison.on text { fill: var(--bg); }
    .halo, text.halo { stroke: var(--bg); stroke-width: 7; stroke-linejoin: round; paint-order: stroke; }
    .planet { font-weight: 700; }
    .planet[data-body] { cursor: pointer; }
    .lead { fill: none; stroke: var(--ink); stroke-width: 1.3; opacity: 0.4; transition: opacity 0.2s; }
    .lead.on { opacity: 1; }
    .dot { fill: var(--ink); }
    .dot.open { fill: var(--bg); stroke: var(--ink); stroke-width: 2; }
    .badge { cursor: pointer; outline: none; }
    .badge .back { fill: var(--bg); }
    .badge .ring { fill: none; stroke: var(--ink); stroke-width: 3; opacity: 0; }
    .badge:focus-visible .ring { opacity: 1; }
    .badge text { pointer-events: none; transition: opacity 0.2s, scale 0.25s var(--out), fill 0.2s; }
    .badge.quiet text { fill: var(--mute); }
  }
  .dial svg:global(.picked) :global(.badge:not(.on) text) { opacity: 0.4; }
  .dial svg :global(.badge:hover text), .dial svg :global(.badge.on text) { scale: 1.22; opacity: 1 !important; fill: var(--ink) !important; }
  /* After the rules above: ลัคนา stays red when it is quiet, hovered or chosen. */
  .dial svg :global(text.planet.lagna) { fill: var(--lagna) !important; }
  .dial svg :global(.lead.lagna) { stroke: var(--lagna); opacity: 1; }
  .dial svg :global(.dot.lagna) { fill: var(--lagna); }

  .dock { position: relative; z-index: 2; flex: none; padding: 0 16px 12px; }
  /* The place of the time: a panel like the one on the right, and in it the track that is dragged. */
  .time { padding: 8px 16px 12px; background: var(--panel); border-top: 1px solid var(--line); }
  .controls { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: 8px; margin-bottom: 8px; }
  .controls > div { display: flex; align-items: center; gap: 6px; }
  .controls > div:first-child { justify-self: end; gap: 2px; }
  .controls :global(.when) { display: grid; justify-items: center; padding: 3px 12px; border-radius: 11px; transition: background 0.15s; }
  .controls :global(.when:hover), .controls :global(.when[aria-expanded='true']) { background: var(--soft); }
  .controls b { font-size: 16px; line-height: 1.4; font-weight: 600; white-space: nowrap; }
  .controls b :global(svg) { margin-left: 5px; color: var(--mute); vertical-align: -2px; }
  .controls .short, .now :global(svg) { display: none; }
  .date { width: 340px; max-width: 100%; }
  canvas { display: block; width: 100%; height: 74px; border-radius: 12px; background: var(--bg); box-shadow: 0 0 0 1px var(--line); cursor: grab; touch-action: none; }
  canvas:active { cursor: grabbing; }
  .thumbs { display: flex; justify-content: center; gap: 10px; animation: appear 0.35s var(--out); }
  @keyframes appear { from { opacity: 0; } }
  .thumbs button { width: 106px; padding: 6px 10px 5px; border-radius: 14px; text-align: center; font-size: 12.5px; color: var(--mute); transition: background 0.2s, color 0.2s; }
  .thumbs button:hover { background: var(--soft); }
  .thumbs [aria-pressed='true'] { background: var(--soft); color: var(--ink); font-weight: 600; }
  .table { display: block; width: 100%; }
  .table rect { fill: none; stroke: var(--edge); stroke-width: 3; }
  .table text { font-size: 44px; font-weight: 700; text-anchor: middle; dominant-baseline: central; fill: var(--ink); }

  /* A low window: the names alone, and the room goes to the chart. */
  @container stage (max-height: 740px) {
    .thumbs { gap: 4px; }
    .thumbs :global(svg) { display: none; }
    .thumbs button { width: auto; padding: 5px 13px; border-radius: 9px; font-size: 14px; }
  }
  @container stage (max-width: 700px) {
    .controls .long { display: none; }
    .controls .short { display: inline; }
    .now { width: 32px; padding: 0; }
    .now span { display: none; }
    .now :global(svg) { display: block; }
  }
  @container stage (max-width: 520px) {
    .controls { grid-template-columns: auto auto; justify-content: center; gap: 4px 12px; }
    .controls :global(.when) { grid-area: 1 / 1 / 2 / -1; }
  }
  @media (max-width: 760px) {
    .now { width: 44px; }
    .thumbs button { min-height: 44px; }
    .controls :global(.when) { min-height: 44px; }
  }
  @media (prefers-reduced-motion: reduce) { .dial { transition: none; } .dial svg :global(.badge text) { transition: none; } }
</style>
