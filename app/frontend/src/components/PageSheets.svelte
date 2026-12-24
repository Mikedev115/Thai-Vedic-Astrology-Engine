<script module lang="ts">
  let lastWhole = true // until the program closes
</script>

<script lang="ts">
  import { untrack } from 'svelte'
  import { GAP, layOut, MOST_ROWS, PAPER, prepare, replace, STEP, topOf, type Sheets } from '../lib/pages'
  import Icon from './Icon.svelte'

  // The pages of a PDF as sheets of paper. The report comes as a page of its own, so
  // it lives in a frame without scripts; the sheets lie behind that frame.
  let { html, part = '' }: { html: string; part?: string } = $props()
  const PX = 96 / 25.4 // of a millimetre
  const EDGE = 20
  const SIDE = 60 // the buttons beside the sheets

  let area: HTMLElement
  let frame: HTMLIFrameElement
  let width = $state(0)
  let room = $state(0)
  let whole = $state(lastWhole) // a whole sheet, or as wide as there is room
  let top = $state(0)
  let sheets = $state.raw<Sheets | null>(null)
  const first = untrack(() => html)
  let shown = ''
  let ready = false

  const wide = $derived(Math.min(1.15, (width - 2 * SIDE) / (PAPER.width * PX)))
  const scale = $derived(Math.max(0.2, whole ? Math.min(wide, (room - 2 * EDGE) / (PAPER.height * PX)) : wide))
  const step = $derived(STEP * PX * scale)
  const height = $derived((sheets?.count ?? 1) * STEP - GAP)
  const now = $derived(Math.max(1, Math.min(sheets?.count ?? 1, Math.floor((top + step * 0.4) / step) + 1)))

  async function loaded() {
    const doc = frame.contentDocument
    if (!doc || ready) return
    await prepare(doc)
    if (!frame?.isConnected) return // closed in the meantime
    ready = true
    shown = first
    sheets = layOut(doc)
    if (html !== first) update(html, part)
  }

  function update(html: string, part: string) {
    const doc = frame.contentDocument
    if (!ready || !doc || html === shown) return
    shown = html
    replace(doc, html)
    sheets = layOut(doc)
    // What was just chosen can be on another page.
    const at = part ? topOf(doc, part) : null
    if (at === null) return
    const y = at * PX * scale
    if (y < area.scrollTop || y > area.scrollTop + area.clientHeight * 0.6) go(y - 24)
  }
  $effect(() => {
    const [h, p] = [html, part]
    untrack(() => update(h, p))
  })

  function zoom() {
    const page = now
    lastWhole = whole = !whole
    go((page - 1) * step, true)
  }

  function go(y: number, jump = false) {
    const calm = jump || matchMedia('(prefers-reduced-motion: reduce)').matches
    // After the new height is on screen.
    requestAnimationFrame(() => area?.scrollTo({ top: Math.max(0, y), behavior: calm ? 'auto' : 'smooth' }))
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class="area scroll" role="region" aria-label="ตัวอย่างเอกสาร" tabindex="0" data-sheets={sheets?.count} bind:this={area} bind:clientWidth={width} bind:clientHeight={room} onscroll={(e) => (top = e.currentTarget.scrollTop)}>
  <div class="box" style:width="{PAPER.width * PX * scale}px" style:height="{height * PX * scale}px">
    <div class="stage" style:width="{PAPER.width}mm" style:height="{height}mm" style:transform="scale({scale})">
      {#each { length: sheets?.count ?? 1 }, i (i)}
        <div class="sheet" style:top="{i * STEP}mm" style:height="{PAPER.height}mm">
          {#if sheets}<p><span>Astro</span><span>หน้า {i + 1}{sheets.cut ? '' : ` / ${sheets.count}`}</span></p>{/if}
        </div>
      {/each}
      <iframe title="ตัวอย่างเอกสาร" class={{ ready: sheets }} sandbox="allow-same-origin" tabindex="-1" srcdoc={first} bind:this={frame} onload={loaded}></iframe>
    </div>
  </div>
  {#if sheets?.cut}<p class="cut-off">ตัวอย่างแสดง {MOST_ROWS} แถวแรก ไฟล์จริงมีครบทุกเหตุการณ์</p>{/if}
</div>
{#if sheets}
  <div class="pager">
    <button type="button" class="tool" aria-label={whole ? 'ขยายให้เต็มความกว้าง' : 'ย่อให้เห็นทั้งหน้า'} title={whole ? 'ขยาย' : 'เห็นทั้งหน้า'} onclick={zoom}><Icon name={whole ? 'plus' : 'minus'} /></button>
    <button type="button" class="tool up" aria-label="หน้าก่อน" disabled={now === 1} onclick={() => go((now - 2) * step)}><Icon name="down" /></button>
    <span class="tab" data-page><b>{now}</b><br />{sheets.count}{sheets.cut ? '+' : ''}</span>
    <button type="button" class="tool" aria-label="หน้าถัดไป" disabled={now === sheets.count} onclick={() => go(now * step)}><Icon name="down" /></button>
  </div>
{/if}

<style>
  .area { height: 100%; padding: 20px; }
  .area:focus-visible { outline-offset: -3px; }
  .box { margin: 0 auto; }
  .stage { position: relative; transform-origin: 0 0; }
  /* Paper is white in both themes. */
  .sheet { position: absolute; left: 0; width: 100%; background: #fff; box-shadow: 0 0 0 1px rgb(0 0 0 / 0.06), 0 6px 24px rgb(0 0 0 / 0.1); }
  .sheet p { position: absolute; inset: auto 14mm 6.8mm; display: flex; justify-content: space-between; font-size: 9pt; line-height: 1.4; color: #6a6a6f; }
  /* The mouse wheel and the keyboard belong to the sheets. A frame of another colour scheme would not be clear. */
  iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; color-scheme: light; pointer-events: none; opacity: 0; transition: opacity 0.2s; }
  iframe.ready { opacity: 1; }
  .cut-off { margin-top: 16px; text-align: center; color: var(--mute); }
  .pager {
    position: absolute; bottom: 16px; right: 16px; display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 3px; border-radius: 12px;
    background: var(--panel); box-shadow: 0 0 0 1px var(--line);
  }
  .pager span { text-align: center; line-height: 1.3; font-size: 12.5px; color: var(--mute); }
  .pager b { color: var(--ink); }
  .up { rotate: 180deg; }
  @media (max-width: 760px) { .area { height: 80vh; } }
</style>
