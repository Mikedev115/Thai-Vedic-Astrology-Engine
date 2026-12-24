<script lang="ts">
  import { untrack } from 'svelte'
  import { api } from '../lib/api'
  import { app } from '../lib/app.svelte'
  import { Task } from '../lib/task.svelte'
  import { degrees, personName } from '../lib/text'
  import { clockAt, isClock, longDate, momentNear, offsetText, step, time, type Clock, type Unit } from '../lib/time'
  import type { Body, Placement, Transit } from '../lib/types'
  import Aspects from '../components/Aspects.svelte'
  import DateFields from '../components/DateFields.svelte'
  import Dial from '../components/Dial.svelte'
  import NeedPerson from '../components/NeedPerson.svelte'
  import Num from '../components/Num.svelte'
  import Problem from '../components/Problem.svelte'
  import Scanner from '../components/Scanner.svelte'
  import Segmented from '../components/Segmented.svelte'

  const chart = $derived(app.view?.chart)
  const birth = $derived(chart?.birth)
  const zone = $derived(birth?.timezone ?? '')

  let tab = $state<'sky' | 'scan'>('sky')
  const thisMinute = () => Math.floor(Date.now() / 60_000) * 60_000
  // UTC. An object, so that setting the same moment again also resets the fields.
  let at = $state.raw({ ms: thisMinute() })
  const clock = $derived(birth ? clockAt(at.ms, birth.timezone) : null)
  let problem = $state('')
  const sky = new Task<Transit>()
  let selected = $state<Body | null>(null)
  let unit = $state<Unit>('day')
  const units: { value: Unit; text: string }[] = [
    { value: 'day', text: 'วัน' }, { value: 'month', text: 'เดือน' }, { value: 'year', text: 'ปี' },
  ]

  function read(moment: number) {
    at = { ms: moment }
    const natal = birth
    if (natal) void sky.run(() => api.TransitAt(natal, new Date(moment).toISOString()))
  }
  const goTo = (c: Clock) => read(momentNear(c, zone).getTime())
  const reach = (by: number) => !problem && !!clock && isClock(step(clock, unit, by))

  // Read again when another chart is opened; an old answer never fits a new person.
  let shownFor = ''
  $effect(() => {
    if (app.screen !== 'transit' || !birth) return
    if (app.key === shownFor) return
    shownFor = app.key
    selected = null
    sky.reset()
    read(untrack(() => at.ms))
  })

  function status(p: Placement): string {
    const own = p.retrograde && p.body !== 'Rahu' && p.body !== 'Ketu' ? ['พักร'] : []
    return [...own, ...(p.combust ? ['ดับ'] : []), ...(p.dignities ?? [])].join(' ') || '–'
  }

  // The answer itself says which moment it is for.
  const shown = $derived(sky.value ? clockAt(sky.value.moment, zone) : null)
</script>

<section class="head">
  <div>
    <h1>ดาวจร</h1>
    {#if birth}<p class="lead">{personName(birth)}</p>{/if}
  </div>
  {#if chart}
    <Segmented label="มุมมอง" bind:value={tab} options={[{ value: 'sky', text: 'ดูตามวันเวลา' }, { value: 'scan', text: 'ค้นหาเหตุการณ์' }]} />
  {/if}
</section>

{#if !chart || !birth || !clock}
  <NeedPerson text="ดาวจรอ่านจากเรือนของดวงกำเนิด เปิดดวงของคนที่ต้องการดูก่อน" />
{:else}
  <div class="stack" hidden={tab !== 'sky'}>
    <section class="tile when">
      <DateFields label="วันเวลาของดาวจร" value={clock} withTime {zone} bind:problem onchange={goTo} />
      <div class="row steps">
        <button class="pill quiet" disabled={!reach(-1)} onclick={() => goTo(step(clock, unit, -1))} data-step="back">ย้อน</button>
        <Segmented label="เลื่อนทีละ" options={units} bind:value={unit} />
        <button class="pill quiet" disabled={!reach(1)} onclick={() => goTo(step(clock, unit, 1))} data-step="next">ถัดไป</button>
        <button class="pill" onclick={() => read(thisMinute())}>ตอนนี้</button>
      </div>
    </section>

    <Problem text={sky.error} retry={() => read(at.ms)} />
    {#if sky.busy && !sky.value}<p class="mute" role="status">กำลังคำนวณดาวจร…</p>{/if}

    {#if sky.value && shown}
      <div class={['stack', { busy: sky.busy }]} aria-busy={sky.busy}>
        <section class="tile">
          <div class="title">
            <div aria-live="polite">
              <h2 data-shown>{longDate(shown)} เวลา {time(shown)}</h2>
              <p class="mute">เวลาตามเขตเวลาเกิด {zone} ({offsetText(sky.value.moment, zone)})</p>
            </div>
            <button class="pill main" disabled={sky.busy || !!problem}
              onclick={() => app.exporter.open({ report: 'transit', a: birth, b: null, at: sky.value!.moment, scan: null })}>ส่งออก</button>
          </div>
          <div class="legend mute">
            <span><span class="dot"></span>ดาวกำเนิด</span><span><span class="dot out"></span>ดาวจร</span><span>ชื่อเรือนนับจากลัคนากำเนิด</span>
          </div>
          <Dial d1={chart.d1} d9={chart.d9} transit={sky.value.placements} {selected} onselect={(b) => (selected = b)} />
        </section>

        <section class="tile">
          <h2>ตำแหน่งดาวจร</h2>
          <div class="scroll-x">
            <table class="t">
              <thead><tr>{#each ['ดาวจร', 'ราศี', 'องศา', 'นักษัตร', 'บาท', 'เรือน', 'สถานะและมาตรฐาน'] as h (h)}<th scope="col">{h}</th>{/each}</tr></thead>
              <tbody>
                {#each sky.value.placements as p (p.body)}
                  <tr class={{ on: selected === p.body }} data-row={p.body}>
                    <th scope="row"><button type="button" aria-pressed={selected === p.body} onclick={() => (selected = selected === p.body ? null : p.body)}><Num body={p.body} outline /></button></th>
                    <td>{app.names.signs[p.sign - 1]}</td><td>{degrees(p.degreeInSign)}</td>
                    <td>{app.names.nakshatras[p.nakshatra - 1]}</td><td>{p.pada}</td><td>{app.names.houses[p.house - 1]}</td>
                    <td>{status(p)}</td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        </section>

        <section class="tile">
          <h2>มุมถึงดวงกำเนิด</h2>
          <Aspects aspects={sky.value.aspects} headA="ดาวจร" headB="ดาวกำเนิด" outline {selected} none="ไม่มีดาวจรทำมุมกับดวงกำเนิด" />
        </section>
      </div>
    {/if}
  </div>
  <div class="stack" hidden={tab !== 'scan'}>
    <Scanner {birth} onshow={(moment) => { tab = 'sky'; read(new Date(moment).getTime()); window.scrollTo(0, 0) }} />
  </div>
{/if}

<style>
  .when { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 18px 24px; }
  .steps .pill { min-height: 46px; }
  .title { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 14px; }
  .title h2 { margin-bottom: 4px; }
  .legend { display: flex; flex-wrap: wrap; gap: 6px 22px; margin: 14px 0; }
  .legend > span { display: inline-flex; align-items: center; gap: 8px; }
  .dot { width: 16px; height: 16px; border-radius: 50%; background: var(--ink); }
  .dot.out { background: none; box-shadow: inset 0 0 0 2px var(--ink); }
  table { min-width: 760px; }
  th button { padding: 0; font-weight: 600; }
  tr.on > * { background: var(--bg); }
  tr.on > :first-child { border-radius: 12px 0 0 12px; box-shadow: inset 4px 0 0 var(--ink); }
  tr.on > :last-child { border-radius: 0 12px 12px 0; }
</style>
