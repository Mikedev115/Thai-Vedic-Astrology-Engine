<script module lang="ts">
  export type NatalTab = 'planets' | 'tables' | 'aspects' | 'yogas' | 'dasha'
</script>

<script lang="ts">
  import { app } from '../lib/app.svelte'
  import { buddhist, clockAt, shortDate } from '../lib/time'
  import type { Body, ChartView } from '../lib/types'
  import Aspects from '../components/Aspects.svelte'
  import DivisionTables from '../components/DivisionTables.svelte'
  import Num from '../components/Num.svelte'
  import Periods, { type Period } from '../components/Periods.svelte'

  let { view, tab }: { view: ChartView; tab: NatalTab } = $props()
  const chart = $derived(view.chart)
  const division = $derived(chart[app.division])
  const title = $derived({ d1: 'ราศีจักร', d3: 'ตรียางค์จักร', d9: 'นวางค์จักร' }[app.division])
  const tanu = $derived(view.tanuSet)
  const choose = (b: Body) => (app.selected = app.selected === b ? null : b)

  const now = Date.now()
  const ms = (t: string) => Date.parse(t)
  const running = (p: { start: string; end: string }) => ms(p.start) <= now && now < ms(p.end)
  const year = (t: string) => buddhist(clockAt(t, chart.birth.timezone).year)
  const dashas = $derived<Period[]>(tab !== 'dasha' ? [] : chart.dashas.map((d) => ({
    body: d.lord, part: (ms(d.end) - ms(d.start)) / 31_557_600_000 / 20, range: `${year(d.start)}–${year(d.end)}`, now: running(d),
    sub: (d.sub ?? []).map((s) => ({ body: s.lord, range: shortDate(clockAt(s.start, chart.birth.timezone)), now: running(s) })),
  })))
  const current = $derived(chart.dashas.find(running))

  /** The chosen row comes into view, also when it was chosen on the dial. */
  const seen = (body: Body) => (node: HTMLElement) => {
    if (app.selected === body) node.scrollIntoView({ block: 'nearest' })
  }
</script>

{#if tab === 'planets'}
  {#each view.rows as r (r.body)}
    {const on = $derived(app.selected === r.body)}
    <button type="button" class={['item', { on }]} aria-pressed={on} aria-expanded={on} data-row={r.body} onclick={() => choose(r.body)} {@attach seen(r.body)}>
      <Num body={r.body} /><b>{r.name}</b><span class="end">{r.sign} {r.degree}</span>
      <span class="under">เรือน{r.house}{#each r.marks ?? [] as m, i (i)}<span class="chip {m.tone}">{m.text}</span>{/each}{#if r.poison}<span class="chip weak">{r.poison}</span>{/if}</span>
    </button>
    <div class={['fold', { open: on }]}>
      <div>
        <dl>
          <dt>นักษัตร</dt><dd>{r.nakshatra}</dd><dt>บาท</dt><dd>{r.pada}</dd>
          <dt>ฤกษ์</dt><dd>{r.rerk}</dd><dt>นวางค์</dt><dd>{r.navamsa}</dd>
          <dt>ตรียางค์</dt><dd>{r.drekkana}</dd><dt>เจ้าเรือน</dt><dd>{r.lordships?.join(' ') || '–'}</dd>
        </dl>
      </div>
    </div>
  {/each}
  <p class="none small">ตนุเศษคือ{app.names.bodies[tanu.body]} จาก {tanu.firstCount} × {tanu.secondCount} = {tanu.product} หารด้วย 7 เหลือเศษ {tanu.remainder}</p>
{:else if tab === 'tables'}
  <DivisionTables table={view.tables[app.division]} {title} />
{:else if tab === 'aspects'}
  <div class="part"><h3>{title}</h3></div>
  <Aspects aspects={division.aspects} selected={app.selected} label="มุมสัมพันธ์" none={app.selected ? 'ดาวที่เลือกไม่ทำมุมกับดาวอื่น' : 'ไม่มีดาวทำมุมกันในระยะที่กำหนด'} />
{:else if tab === 'yogas'}
  <div class="part"><h3>{title}</h3></div>
  <ul class="yogas">
    {#each division.yogas ?? [] as y, i (i)}
      <li>
        <b>{y.name}</b> <span class="chip {y.good ? 'strong' : ''}">{y.good ? 'ส่งเสริม' : 'ควรระวัง'}</span>
        <p>{y.description}</p>
        <p class="mute small">{(y.bodies ?? []).map((b) => app.names.bodies[b]).join(' ')}{#if app.names.houses[y.house - 1]}{' '}เรือน{app.names.houses[y.house - 1]}{/if}</p>
      </li>
    {:else}<li class="mute">ไม่พบโยคในจักรนี้</li>{/each}
  </ul>
{:else}
  <div class="part"><h3>มหาทศา{current ? app.names.bodies[current.lord] : ''}</h3></div>
  <Periods list={dashas} inner="ดาวแทรกและวันที่เริ่ม" />
{/if}

<style>
  dl { display: grid; grid-template-columns: auto 1fr auto 1fr; gap: 3px 10px; padding: 4px 8px 10px 44px; font-size: 13px; }
  dt { color: var(--mute); }
  .yogas li { padding: 6px 8px; }
  .yogas b { font-weight: 500; }
  .yogas p:not(.small) { font-size: 13px; }
</style>
