<script lang="ts">
  import { app, type Division } from '../lib/app.svelte'
  import { Dial } from '../lib/dial'
  import { Ruler } from '../lib/ruler'
  import { eventText, personName } from '../lib/text'
  import { theme } from '../lib/theme.svelte'
  import { birthLine, clockAt, longDate, offsetText, shortDate, time, type Unit } from '../lib/time'
  import DateWheels from '../components/DateWheels.svelte'
  import Icon from '../components/Icon.svelte'
  import Popover from '../components/Popover.svelte'
  import Problem from '../components/Problem.svelte'
  import Segmented from '../components/Segmented.svelte'
  import Wheel from '../components/Wheel.svelte'

  // One dial for the sky and for a birth. It stays while the menu changes, so the
  // planets glide from one to the other.
  let { moon }: { moon: boolean } = $props()
  const { sky } = app

  const chart = $derived(app.view?.chart)
  const birth = $derived(chart?.birth)
  const natal = $derived(app.screen === 'natal')
  const inSky = $derived(app.screen === 'sky')
  const divisions: { value: Division; text: string; short: string }[] = [
    { value: 'd1', text: 'ราศีจักร', short: 'ราศี' }, { value: 'd9', text: 'นวางค์จักร', short: 'นวางค์' }, { value: 'd3', text: 'ตรียางค์จักร', short: 'ตรียางค์' },
  ]
  const units: { value: Unit; text: string }[] = [{ value: 'day', text: 'วัน' }, { value: 'month', text: 'เดือน' }, { value: 'year', text: 'ปี' }]

  let dial = $state.raw<Dial>()
  function setDial(node: SVGSVGElement) {
    dial = new Dial(node, app.names, (b) => (app.selected = b))
    return () => dial?.stop()
  }
  $effect(() => {
    if (!dial || !(natal || inSky)) return
    const mine = natal ? chart : app.companion ? chart : null
    dial.show({
      chart: mine ? mine[natal ? app.division : 'd1'] : null, d9: mine?.d9 ?? null, sky: natal ? null : sky.spots, full: app.full, selected: app.selected,
    })
  })

  let ruler = $state.raw<Ruler>()
  function setRuler(node: HTMLCanvasElement) {
    ruler = new Ruler(node, sky, app.names, (e) => `${eventText(e, app.names)} ${shortDate(clockAt(e.time, sky.zone))}`)
    return () => ruler?.stop()
  }
  $effect(() => {
    void [sky.t, sky.zone, sky.knows(sky.t, sky.t), theme.current]
    if (inSky) ruler?.show(moon)
  })
  // Years that arrive later.
  $effect(() => {
    void sky.events(sky.t - 200 * 86_400_000, sky.t + 200 * 86_400_000).length
    if (inSky) ruler?.show(moon)
  })

  const clock = $derived(sky.clock)
  let timer: ReturnType<typeof setTimeout> | undefined
  let picked = $state.raw(sky.clock)

  function rulerKey(e: KeyboardEvent) {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (!by) return
    e.preventDefault()
    e.stopPropagation()
    sky.step(by)
  }
</script>

<div class="bar">
  <div class="title">
    {#if inSky}
      <Popover kind="when" title="เลือกวันและเวลา" onopen={() => (picked = sky.clock)}>
        {#snippet button()}<h1 data-shown>{longDate(clock)}<Icon name="down" /></h1>{/snippet}
        {#snippet children()}
          <div class="date"><DateWheels label="วันเวลาของดาวจร" withTime value={picked} onchange={(c) => {
            picked = c
            clearTimeout(timer)
            timer = setTimeout(() => sky.goToClock(c), 160)
          }} /></div>
        {/snippet}
      </Popover>
      <p class="mute tab cut"><span data-time>{time(clock)}</span> {sky.zone} ({offsetText(sky.t, sky.zone)})</p>
    {:else if birth}
      <h1 class="cut">{personName(birth)}</h1>
      <p class="mute cut lead">{birthLine(birth)} {birth.place}</p>
    {:else if !app.lost}
      <h1>ดวงกำเนิด</h1>
    {/if}
  </div>
  <div class="tools">
    {#if inSky}
      {#if birth && app.against}
        <span class="with"><span class="cut">เทียบกับ {personName(birth)}</span><button type="button" class="tool" aria-label="ดูดาวจรอย่างเดียว" title="ดูดาวจรอย่างเดียว" onclick={() => (app.against = false)}><Icon name="close" /></button></span>
        <button type="button" class="pill" disabled={!sky.settled} onclick={() => app.exporter.open({ report: 'transit', a: birth, b: null, at: sky.reading.value!.moment, scan: null })}>ส่งออก</button>
      {:else if birth}
        <button type="button" class="pill" onclick={() => (app.against = true)}>เทียบกับ {personName(birth).slice(0, 18)}</button>
      {/if}
    {:else if birth}
      {#if app.full}<Segmented label="เลือกจักร" options={divisions.map((d) => ({ value: d.value, text: d.short }))} bind:value={app.division} />{/if}
      {#if app.stored && !app.saved}
        <button type="button" class="pill" disabled={app.saving || app.natal.busy} onclick={() => app.save(true)}>บันทึกเป็นดวงใหม่</button>
      {/if}
      {#if !app.saved}
        <button type="button" class="pill main" disabled={app.saving || app.natal.busy} onclick={() => app.save(false)} data-save>{app.saving ? 'กำลังบันทึก…' : app.stored ? 'บันทึกการแก้ไข' : 'บันทึก'}</button>
      {/if}
      <button type="button" class="pill" onclick={() => app.edit(birth)}>แก้ไข</button>
      <button type="button" class="pill" onclick={() => app.exporter.open({ report: 'natal', a: birth, b: null, at: null, scan: null })}>ส่งออก</button>
    {/if}
    {#if inSky || birth}
      <button type="button" class="pill" aria-pressed={app.full} title="แสดงนักษัตร ฤกษ์ ตรียางค์ และนวางค์" onclick={() => (app.full = !app.full)}>{app.full ? 'จักรย่อ' : 'จักรเต็ม'}</button>
    {/if}
  </div>
</div>

{#if natal && (app.saveError || app.lost || !birth)}
  <div class="message">
    {#if app.lost}
      <h1>{personName(app.lost)}</h1>
      <Problem text={app.natal.error} retry={() => app.open(app.lost!)} />
      <button type="button" class="pill" onclick={() => app.edit(app.lost!)}>แก้ไขข้อมูลเกิด</button>
    {:else if !birth}
      <p class="mute">{app.natal.busy ? 'กำลังเปิดดวง…' : 'ยังไม่ได้เลือกดวง เลือกจากคลังด้านซ้าย หรือกดดวงใหม่'}</p>
      {#if !app.natal.busy}<button type="button" class="pill main" onclick={() => app.startNew()}>ดวงใหม่</button>{/if}
    {:else if !app.trouble}
      <Problem text={app.saveError} />
    {/if}
  </div>
{/if}

<div class={['dial', { full: app.full, away: natal && !birth }]} aria-busy={app.natal.busy}>
  <svg viewBox="-640 -556 1280 1112" role="group" {@attach setDial}
    aria-label={natal ? 'จักรราศีของดวงกำเนิด' : app.companion ? 'จักรราศี วงในคือดวงกำเนิด วงนอกคือดาวจร' : 'จักรราศีของดาวจร'}></svg>
</div>

<div class="dock" hidden={!inSky}>
  <div class="controls">
    <button type="button" class="tool" aria-label="ย้อน" title="ย้อน (←)" disabled={!sky.canStep(-1)} onclick={() => sky.step(-1)} data-step="back"><Icon name="back" /></button>
    <button type="button" class="tool" aria-label={sky.playing ? 'หยุด' : 'เล่น'} title="{sky.playing ? 'หยุด' : 'เล่น'} (Space)" onclick={() => sky.play()} data-play><Icon name={sky.playing ? 'pause' : 'play'} /></button>
    <button type="button" class="tool" aria-label="ถัดไป" title="ถัดไป (→)" disabled={!sky.canStep(1)} onclick={() => sky.step(1)} data-step="next"><Icon name="next" /></button>
    <Segmented label="เลื่อนทีละ" options={units} bind:value={sky.unit} />
    <button type="button" class="pill" disabled={sky.live} onclick={() => sky.now()}>ตอนนี้</button>
  </div>
  <canvas {@attach setRuler} tabindex="0" role="slider" aria-label="เลื่อนเวลา" aria-valuenow={Math.round(sky.t / 86_400_000)} aria-valuetext={longDate(clock)} onkeydown={rulerKey}></canvas>
</div>

{#if natal && chart && !app.full}
  <div class="dock thumbs" role="group" aria-label="เลือกจักร">
    {#each divisions as d (d.value)}
      <button type="button" aria-pressed={app.division === d.value} onclick={() => (app.division = d.value)} data-division={d.value}>
        <Wheel name={d.text} placements={chart[d.value].placements} /><span>{d.text}</span>
      </button>
    {/each}
  </div>
{/if}

<style>
  .bar { position: relative; z-index: 2; display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; min-height: 58px; padding: 12px 16px 0; }
  .title { flex: 1 1 200px; }
  .title :global(.when) { display: block; margin: -4px -8px; padding: 4px 8px; border-radius: 9px; transition: background 0.15s; }
  .title :global(.when:hover), .title :global(.when[aria-expanded='true']) { background: var(--soft); }
  .title h1 :global(svg) { margin-left: 4px; color: var(--mute); vertical-align: -2px; }
  .date { width: 340px; max-width: 100%; }
  .tools { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 6px; }
  .with { display: flex; align-items: center; gap: 2px; max-width: 210px; height: 32px; padding: 0 4px 0 12px; border-radius: 99px; box-shadow: inset 0 0 0 1px var(--line); }
  .with .tool { width: 24px; height: 24px; border-radius: 50%; }
  .message { position: absolute; z-index: 1; inset: 76px 16px auto; display: flex; flex-direction: column; align-items: flex-start; gap: 12px; max-width: 460px; }

  .dial { position: relative; flex: 1; min-height: 0; transition: opacity 0.25s; }
  .away { opacity: 0; visibility: hidden; }
  svg { position: absolute; inset: 0; display: block; width: 100%; height: 100%; max-width: 783px; max-height: 680px; margin: auto; overflow: visible; user-select: none; }
  .full svg { max-width: 1036px; max-height: 900px; }
  svg :global {
    text { text-anchor: middle; dominant-baseline: central; fill: var(--ink); }
    .line { fill: none; stroke: var(--line); stroke-width: 1.3; vector-effect: non-scaling-stroke; }
    .tick { fill: none; stroke: var(--edge); stroke-width: 1; vector-effect: non-scaling-stroke; }
    .strong { fill: none; stroke: var(--ink); stroke-width: 1.6; vector-effect: non-scaling-stroke; }
    .quiet { fill: var(--mute); }
    .fade { transition: opacity 0.35s; }
    .halo, text.halo { stroke: var(--bg); stroke-width: 7; stroke-linejoin: round; paint-order: stroke; }
    .planet { font-weight: 700; }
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
  svg:global(.picked) :global(.badge:not(.on) text) { opacity: 0.4; }
  svg :global(.badge:hover text), svg :global(.badge.on text) { scale: 1.22; opacity: 1 !important; fill: var(--ink) !important; }
  /* After the rules above: ลัคนา stays red when it is quiet, hovered or chosen. */
  svg :global(text.planet.lagna) { fill: var(--lagna) !important; }
  svg :global(.lead.lagna) { stroke: var(--lagna); opacity: 1; }
  svg :global(.dot.lagna) { fill: var(--lagna); }

  .dock { flex: none; padding: 0 16px 12px; }
  .controls { display: flex; align-items: center; justify-content: center; gap: 6px; margin-bottom: 6px; }
  canvas { display: block; width: calc(100% + 32px); height: 58px; margin: 0 -16px; cursor: grab; touch-action: none; }
  canvas:active { cursor: grabbing; }
  canvas:focus-visible { outline-offset: -2px; }
  .thumbs { display: flex; justify-content: center; gap: 10px; }
  .thumbs button { width: 106px; padding: 6px 10px 5px; border-radius: 14px; text-align: center; font-size: 12.5px; color: var(--mute); transition: background 0.2s, color 0.2s; }
  .thumbs button:hover { background: var(--soft); }
  .thumbs [aria-pressed='true'] { background: var(--soft); color: var(--ink); font-weight: 600; }
  @media (max-width: 760px) { .bar { flex-wrap: wrap; } }
  @media (prefers-reduced-motion: reduce) { svg :global(.badge text) { transition: none; } }
</style>
