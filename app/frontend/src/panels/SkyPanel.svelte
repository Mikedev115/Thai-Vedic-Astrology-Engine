<script module lang="ts">
  export type SkyTab = 'stars' | 'events' | 'aspects' | 'search'
</script>

<script lang="ts">
  import { app } from '../lib/app.svelte'
  import { degrees, eventText } from '../lib/text'
  import { MONTHS_SHORT, clockAt, time, type Clock } from '../lib/time'
  import { PLANETS, type Body, type Mark, type Placement } from '../lib/types'
  import Aspects from '../components/Aspects.svelte'
  import Num from '../components/Num.svelte'
  import Problem from '../components/Problem.svelte'
  import TaksaNow from '../components/TaksaNow.svelte'

  let { tab }: { tab: SkyTab } = $props()
  const { sky } = app
  const DAY = 86_400_000

  const spots = $derived(new Map(sky.spots.map((s) => [s.body, s])))
  // A row is one answer of Go, never the degrees of one moment beside the house of
  // another. The path of the dial stands in only as long as there is no answer.
  const marks = $derived(new Map(sky.reading.value?.placements.map((p) => [p.body, p]) ?? []))
  const lagna = $derived(sky.person ? app.view?.chart.d1.lagnaSign ?? 0 : 0)

  // The order and the tones of view.go, so that a mark looks the same here as in a birth chart.
  const STRONG = ['เกษตร', 'อุจจ์', 'มหาอุจจ์', 'มหาจักร', 'ราชาโชค', 'มูลตรีโกณ', 'วรโคตม']
  const WEAK = ['ประ', 'นิจ', 'มหานิจ']
  function status(p: Placement): Mark[] {
    const out = (p.dignities ?? []).map((d) => ({ text: d, tone: STRONG.includes(d) ? 'strong' : WEAK.includes(d) ? 'weak' : 'plain' }))
    // Rahu and Ketu always move backward, so that says nothing about them.
    if (p.retrograde && p.body !== 'Rahu' && p.body !== 'Ketu') out.push({ text: 'พักร', tone: 'plain' })
    if (p.combust) out.push({ text: 'ดับ', tone: 'weak' })
    if (p.poison) out.push({ text: p.poison, tone: 'weak' })
    return out
  }

  // Only by the hour, or the list would be made anew with every frame.
  const hour = $derived(Math.floor(sky.goal / 3_600_000) * 3_600_000)
  const next = $derived(sky.events(hour, hour + 400 * DAY).filter((e) => (app.moon || e.body !== 'Moon') && Date.parse(e.time) > hour).slice(0, 14))
  const FEW = 10
  let more = $state(false)
  const midnight = (c: Clock) => Date.UTC(c.year, c.month - 1, c.day)
  function away(then: Clock): string {
    const days = Math.round((midnight(then) - midnight(clockAt(hour, sky.zone))) / DAY)
    return days <= 0 ? 'วันนี้' : days === 1 ? 'พรุ่งนี้' : days < 60 ? `อีก ${days} วัน` : `อีก ${Math.round(days / 30.44)} เดือน`
  }
  const choose = (b: Body) => (app.selected = app.selected === b ? null : b)
  /** The chosen row comes into view, also when it was chosen on the dial. */
  const seen = (body: Body) => (node: HTMLElement) => {
    if (app.selected === body) node.scrollIntoView({ block: 'nearest' })
  }
</script>

{#if tab === 'stars'}
  {#each PLANETS as b (b)}
    {const p = $derived(marks.get(b))}
    {const s = $derived(p ?? spots.get(b))}
    {const on = $derived(app.selected === b)}
    <button type="button" class={['item', { on }]} aria-pressed={on} data-row={b} onclick={() => choose(b)} {@attach seen(b)}>
      <Num body={b} /><b>{app.names.bodies[b]}</b><span class="end">{s ? `${app.names.signs[s.sign - 1]} ${degrees(s.degreeInSign)}` : ''}</span>
      <span class="under">
        {#if p}<span>{#if lagna && p.house}เรือน{app.names.houses[p.house - 1]}{' '}{/if}{app.names.nakshatras[p.nakshatra - 1]} บาท {p.pada}</span>
          {#each status(p) as m (m.text)}<span class="chip {m.tone}">{m.text}</span>{/each}{:else}&nbsp;{/if}
      </span>
    </button>
  {/each}
  <Problem text={sky.reading.error} retry={sky.read} />
  {#if sky.person && app.view?.chart.taksa}<TaksaNow view={app.view} taksa={app.view.chart.taksa} />{/if}
{:else if tab === 'events'}
  <div class="part">
    <h3>กำลังจะเกิด</h3>
    <label class="switch small mute"><input type="checkbox" bind:checked={app.moon} />รวมจันทร์</label>
  </div>
  {#each more ? next : next.slice(0, FEW) as e (e.time + e.body + e.kind)}
    {const c = $derived(clockAt(e.time, sky.zone))}
    <button type="button" class="item event" data-event={e.time} onclick={() => sky.goTo(Date.parse(e.time))}>
      <b class="tab">{c.day} {MONTHS_SHORT[c.month - 1]}</b><Num body={e.body} />
      <span>{eventText(e, app.names)}</span>
      <span class="under tab"><span>{time(c)}{#if lagna}{' '}เรือน{app.names.houses[(e.toSign - lagna + 12) % 12]}{/if}</span><span>{away(c)}</span></span>
    </button>
  {:else}
    <p class="none">{sky.knows(hour, hour + 400 * DAY) ? 'ไม่มีเหตุการณ์ในหนึ่งปีข้างหน้า' : sky.eventsError ? '' : 'กำลังหาเหตุการณ์…'}</p>
  {/each}
  {#if next.length > FEW}<button type="button" class="pill more" onclick={() => (more = !more)}>{more ? 'แสดงน้อยลง' : 'แสดงเพิ่ม'}</button>{/if}
  <Problem text={sky.eventsError} retry={() => sky.retryEvents()} />
{:else if !sky.person}
  <p class="none">เลือกดวงที่มุมซ้ายบน เพื่อดูมุมของดาวจรถึงดวงนั้น</p>
{:else}
  <div class="part"><h3>มุมถึงดวงกำเนิด</h3></div>
  {#if sky.reading.value}
    <Aspects aspects={sky.reading.value.aspects} selected={app.selected} label="มุมของดาวจรถึงดวงกำเนิด" none={app.selected ? 'ดาวที่เลือกไม่ทำมุม' : 'ไม่มีดาวจรทำมุมกับดวงกำเนิด'} />
  {/if}
  <Problem text={sky.reading.error} retry={sky.read} />
{/if}

<style>
  .event { grid-template-columns: 50px 26px minmax(0, 1fr); }
  .event > .under { grid-column: 3; justify-content: space-between; }
  .event > :global(.num) { grid-row: auto !important; }
  .more { width: calc(100% - 16px); margin: 6px 8px 0; }
  .switch { display: flex; align-items: center; gap: 6px; cursor: pointer; }
  .switch input { appearance: none; width: 26px; height: 16px; margin: 0; border-radius: 9px; background: var(--edge); transition: background 0.2s; cursor: pointer; }
  .switch input::before { content: ''; display: block; width: 12px; height: 12px; margin: 2px; border-radius: 50%; background: var(--panel); transition: translate 0.2s var(--out); }
  .switch input:checked { background: var(--ink); }
  .switch input:checked::before { translate: 10px 0; }

</style>
