<script module lang="ts">
  const [WIDE, EDGE] = [304, 14]
  /** The room it needs beside the dial. */
  export const CARD = WIDE + EDGE
  /** Where a body stands, in pixels: x from the middle of the dial, y from the top of the stage. */
  export interface Spot {
    x: number
    y: number
    /** From the middle of the dial to the end of its labels. */
    rim: number
    /** How far the dial stands beside the middle of the stage. */
    aside: number
  }
</script>

<script lang="ts">
  import { app, divisions } from '../lib/app.svelte'
  import type { Body, ChartView } from '../lib/types'
  import Icon from './Icon.svelte'
  import Num from './Num.svelte'

  // What the chosen body holds and which rule gave it, beside the dial.
  let { view, body, spot }: { view: ChartView; body: Body; spot: Spot } = $props()

  const wheel = $derived(view.chart[app.division])
  const rows = $derived(app.division === 'd1' ? view.rows : view.divided[app.division])
  const row = $derived(rows.find((r) => r.body === body)!)
  const house = $derived(wheel.placements.find((p) => p.body === body)!.house)
  const lagna = $derived(body === 'Lagna')

  // The lagna holds little by itself: who rules it, and who stands with it.
  const holds = (text: string) => rows.find((r) => r.marks?.some((m) => m.text === text))
  const lord = $derived(holds('ตนุลัคน์'))
  const tanu = $derived(holds('ตนุเศษ'))
  const inside = $derived(wheel.placements.filter((p) => p.house === 1 && p.body !== 'Lagna').map((p) => p.body))
  const reading = $derived(lagna || body === lord?.body ? wheel.yogas?.find((y) => y.name.startsWith('ตนุลัคน์สถิต')) : undefined)

  const badge = (b: Body) => document.querySelector<SVGElement>(`[data-badge=n${b}]`)
  function go(b: Body | null) {
    app.selected = b
    badge(b ?? body)?.focus() // the button that was pressed is gone
  }

  let width = $state(0)
  let height = $state(0)
  let stage = $state({ width: 0, height: 0 })
  function measure(node: HTMLElement) {
    const outer = node.offsetParent!
    const size = new ResizeObserver(() => (stage = { width: outer.clientWidth, height: outer.clientHeight }))
    size.observe(outer)
    return () => size.disconnect()
  }
  const at = $derived.by(() => {
    const right = spot.x >= 0
    const middle = stage.width / 2 + spot.aside
    let left = middle + (right ? spot.rim : -spot.rim - width)
    // No room beside the dial: over its middle, so that the body itself is never covered.
    if (left < 8 || left + width > stage.width - 8) left = middle + spot.x + (right ? -width - 32 : 32)
    const top = app.saved ? 68 : 108 // under the buttons that save
    return `left:${Math.max(EDGE, Math.min(left, stage.width - width - EDGE))}px;top:${Math.max(top, Math.min(spot.y - 40, stage.height - height - EDGE))}px`
  })
</script>

{#snippet name(b: Body)}<button type="button" class="link" onclick={() => go(b)}>{app.names.bodies[b]}</button>{/snippet}

<section class="card" aria-label={row.name} style="width:{WIDE}px;{at}" data-card={body} bind:offsetWidth={width} bind:offsetHeight={height} {@attach measure}>
  <header>
    <Num {body} />
    <div><h2>{row.name}</h2><small>เรือน{row.house} (เรือนที่ {house})</small></div>
    <div class="end"><b class="tab">{row.sign} {row.degree}</b>{#if app.division !== 'd1'}<small>{divisions.find((d) => d.value === app.division)!.text}</small>{/if}</div>
    <button type="button" class="tool" aria-label="ปิด" title="ปิด (Esc)" onclick={() => go(null)}><Icon name="close" /></button>
  </header>

  <div class="scroll">
    <ul>
      {#each row.marks ?? [] as m (m.text)}<li class={{ long: m.text.length > 11 }}><span class="chip {m.tone}">{m.text}</span><p>{m.why}</p></li>{/each}
      {#if row.poison}<li><span class="chip weak">{row.poison}</span><p>{row.poisonWhy}</p></li>{/if}
      {#if lagna}
        {#each [{ text: 'ตนุลัคน์', row: lord }, { text: 'ตนุเศษ', row: tanu }] as t (t.text)}
          {#if t.row}<li><span class="chip">{t.text}</span><p>{@render name(t.row.body)} อยู่ราศี{t.row.sign} เรือน{t.row.house}</p></li>{/if}
        {/each}
        <li><span class="chip">ร่วมลัคนา</span><p class="row">{#each inside as b (b)}{@render name(b)}{:else}ไม่มีดาว{/each}</p></li>
      {:else if !row.marks?.length && !row.poison}<li class="mute long">ไม่มีสถานะพิเศษ</li>{/if}
    </ul>
    {#if reading}<p class="reading"><b>{reading.name}</b>{reading.description}</p>{/if}
    <dl>
      <dt>นักษัตร</dt><dd>{row.nakshatra}</dd><dt>บาท</dt><dd>{row.pada}</dd>
      <dt>ฤกษ์</dt><dd>{row.rerk}</dd><dt>ตรียางค์</dt><dd>{row.drekkana}</dd>
      <dt>นวางค์</dt><dd>{row.navamsa}</dd>{#if !lagna}<dt>เจ้าเรือน</dt><dd>{row.lordships?.join(' ') || '–'}</dd>{/if}
    </dl>
  </div>
  <button type="button" class="pill" onclick={() => app.showDetail(true)} data-all>รายละเอียดทั้งหมด<Icon name="next" /></button>
</section>

<style>
  .card {
    position: absolute; z-index: 5; display: flex; flex-direction: column; gap: 10px; max-width: calc(100% - 28px); max-height: calc(100% - 82px); padding: 12px;
    border-radius: 16px; background: var(--panel); box-shadow: var(--shadow); animation: come 0.28s var(--out);
  }
  header { display: grid; grid-template-columns: 30px minmax(0, 1fr) auto 28px; align-items: start; gap: 8px; }
  header :global(.num) { margin-top: 7px; }
  h2, header b { display: block; font-size: 15px; line-height: 1.45; font-weight: 600; }
  small { display: block; font-size: 12.5px; color: var(--mute); }
  .end { text-align: end; }
  .tool { width: 28px; height: 28px; margin: -3px -4px 0 0; }
  li { display: grid; grid-template-columns: 74px minmax(0, 1fr); align-items: start; gap: 10px; padding: 5px 0; font-size: 13px; }
  li p { text-wrap: balance; }
  li.long { grid-template-columns: minmax(0, 1fr); gap: 3px; }
  .chip { justify-self: start; margin-top: 1px; }
  .row { gap: 2px 8px; }
  .reading { margin-top: 6px; padding: 8px 10px; border-radius: 10px; background: var(--soft); font-size: 13px; }
  .reading b { display: block; font-weight: 600; }
  dl { display: grid; grid-template-columns: auto minmax(0, 1fr) auto minmax(0, 1fr); gap: 3px 10px; margin-top: 8px; padding-top: 10px; border-top: 1px solid var(--line); font-size: 13px; }
  dt { color: var(--mute); }
  .pill { flex: none; }
  @media (prefers-reduced-motion: reduce) { .card { animation: none; } }
</style>
