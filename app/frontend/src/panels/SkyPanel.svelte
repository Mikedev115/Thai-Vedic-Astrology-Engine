<script lang="ts">
  import { app } from '../lib/app.svelte'
  import { degrees, eventText } from '../lib/text'
  import { MONTHS_SHORT, clockAt, time, type Clock } from '../lib/time'
  import { PLANETS, type Body, type Placement } from '../lib/types'
  import Aspects from '../components/Aspects.svelte'
  import Num from '../components/Num.svelte'
  import Problem from '../components/Problem.svelte'

  let { moon = $bindable() }: { moon: boolean } = $props()
  const { sky } = app
  const DAY = 86_400_000

  const spots = $derived(new Map(sky.spots.map((s) => [s.body, s])))
  const marks = $derived(new Map(sky.reading.value?.placements.map((p) => [p.body, p]) ?? []))
  const lagna = $derived(sky.person ? app.view?.chart.d1.lagnaSign ?? 0 : 0)

  function status(p: Placement): string {
    const own = p.retrograde && p.body !== 'Rahu' && p.body !== 'Ketu' ? ['พักร'] : []
    return [...own, ...(p.combust ? ['ดับ'] : []), ...(p.poison ? [p.poison] : []), ...(p.dignities ?? [])].join(' ')
  }

  // Only by the hour, or the list would be made anew with every frame.
  const hour = $derived(Math.floor(sky.t / 3_600_000) * 3_600_000)
  const next = $derived(sky.events(hour, hour + 400 * DAY).filter((e) => (moon || e.body !== 'Moon') && Date.parse(e.time) > hour).slice(0, 14))
  const FEW = 5
  let more = $state(false)
  const midnight = (c: Clock) => Date.UTC(c.year, c.month - 1, c.day)
  function away(then: Clock): string {
    const days = Math.round((midnight(then) - midnight(clockAt(hour, sky.zone))) / DAY)
    return days <= 0 ? 'วันนี้' : days === 1 ? 'พรุ่งนี้' : days < 60 ? `อีก ${days} วัน` : `อีก ${Math.round(days / 30.44)} เดือน`
  }
  const choose = (b: Body) => (app.selected = app.selected === b ? null : b)
</script>

<div class="part"><h3>ตำแหน่งดาว</h3></div>
{#each PLANETS as b (b)}
  {const s = $derived(spots.get(b))}
  {const p = $derived(marks.get(b))}
  <button type="button" class={['item', { on: app.selected === b }]} aria-pressed={app.selected === b} data-row={b} onclick={() => choose(b)}>
    <Num body={b} /><b>{app.names.bodies[b]}</b>
    <span class="end">{#if s}{app.names.signs[s.sign - 1]} {degrees(s.degreeInSign)}{/if}</span>
    <span class="under">{#if p}{app.names.nakshatras[p.nakshatra - 1]} บาท {p.pada}{#if p.house}{' '}· เรือน{app.names.houses[p.house - 1]}{/if}{#if status(p)}{' '}· <strong>{status(p)}</strong>{/if}{:else}&nbsp;{/if}</span>
  </button>
{/each}
<Problem text={sky.reading.error} retry={sky.read} />

<div class="part">
  <h3>กำลังจะเกิด</h3>
  <label class="switch small mute"><input type="checkbox" bind:checked={moon} />รวมจันทร์</label>
</div>
{#each more ? next : next.slice(0, FEW) as e (e.time + e.body + e.kind)}
  {const c = $derived(clockAt(e.time, sky.zone))}
  <button type="button" class="item event" data-event={e.time} onclick={() => sky.goTo(Date.parse(e.time))}>
    <b class="tab">{c.day} {MONTHS_SHORT[c.month - 1]}</b><Num body={e.body} />
    <span>{eventText(e, app.names)}</span>
    <span class="under tab">{away(c)} {time(c)}{#if lagna}{' '}เรือน{app.names.houses[(e.toSign - lagna + 12) % 12]}{/if}</span>
  </button>
{:else}
  <p class="none">{sky.knows(hour, hour + 400 * DAY) ? 'ไม่มีเหตุการณ์ในหนึ่งปีข้างหน้า' : sky.eventsError ? '' : 'กำลังหาเหตุการณ์…'}</p>
{/each}
{#if next.length > FEW}<button type="button" class="pill more" onclick={() => (more = !more)}>{more ? 'แสดงน้อยลง' : 'แสดงเพิ่ม'}</button>{/if}
<Problem text={sky.eventsError} retry={() => sky.retryEvents()} />

{#if sky.person}
  <div class="part"><h3>มุมถึงดวงกำเนิด</h3></div>
  {#if sky.reading.value}
    <Aspects aspects={sky.reading.value.aspects} selected={app.selected} label="มุมของดาวจรถึงดวงกำเนิด" none={app.selected ? 'ดาวที่เลือกไม่ทำมุม' : 'ไม่มีดาวจรทำมุมกับดวงกำเนิด'} />
  {/if}
{/if}

<style>
  strong { font-weight: 600; color: var(--ink); }
  .event { grid-template-columns: 50px 26px minmax(0, 1fr); }
  .event > .under { grid-column: 3; }
  .event > :global(.num) { grid-row: auto !important; }
  .more { width: calc(100% - 16px); margin: 6px 8px 0; }
  .switch { display: flex; align-items: center; gap: 6px; cursor: pointer; }
  .switch input { appearance: none; width: 26px; height: 16px; margin: 0; border-radius: 9px; background: var(--edge); transition: background 0.2s; cursor: pointer; }
  .switch input::before { content: ''; display: block; width: 12px; height: 12px; margin: 2px; border-radius: 50%; background: var(--panel); transition: translate 0.2s var(--out); }
  .switch input:checked { background: var(--ink); }
  .switch input:checked::before { translate: 10px 0; }
</style>
