<script lang="ts">
  import { onDestroy, untrack } from 'svelte'
  import { api, onProgress } from '../lib/api'
  import { app } from '../lib/app.svelte'
  import { Job } from '../lib/task.svelte'
  import { aspectName, byOrb, degrees, eventText } from '../lib/text'
  import { MONTHS, buddhist, clockAt, dayEnd, dayStart, shortDate, step, time, type Clock } from '../lib/time'
  import { PLANETS, type BirthData, type Body, type ScanResult, type TransitEvent } from '../lib/types'
  import DateFields from './DateFields.svelte'
  import Problem from './Problem.svelte'

  let { birth, onshow }: { birth: BirthData; onshow: (utc: string) => void } = $props()

  const zone = $derived(birth.timezone)
  // svelte-ignore state_referenced_locally
  const today = clockAt(Date.now(), birth.timezone)
  let from = $state.raw<Clock>({ ...today, hour: 0, minute: 0 })
  let to = $state.raw<Clock>({ ...step(today, 'year', 1), hour: 23, minute: 59 })
  // The Moon changes sign every two days and would bury the rest.
  let bodies = $state<Body[]>(PLANETS.filter((b) => b !== 'Moon'))

  const scan = new Job<ScanResult>(() => api.CancelScan())
  let done = $state(0)

  const spans: [string, 'month' | 'year', number][] = [['3 เดือน', 'month', 3], ['1 ปี', 'year', 1], ['5 ปี', 'year', 5], ['10 ปี', 'year', 10]]
  let fromProblem = $state('')
  let toProblem = $state('')
  const wrong = $derived(
    fromProblem ? `วันเริ่มยังไม่ถูกต้อง ${fromProblem}`
      : toProblem ? `วันสิ้นสุดยังไม่ถูกต้อง ${toProblem}`
      : !bodies.length ? 'เลือกดาวอย่างน้อยหนึ่งดวง'
      : dayEnd(to, zone) <= dayStart(from, zone) ? 'วันสิ้นสุดต้องอยู่หลังวันเริ่ม' : '',
  )

  async function start() {
    if (scan.busy || wrong) return
    done = 0
    shown = STEP
    const request = {
      natal: birth, from: dayStart(from, zone).toISOString(), to: dayEnd(to, zone).toISOString(),
      bodies: PLANETS.filter((b) => bodies.includes(b)),
    }
    // Not the highest so far: the last word of a stopped scan can arrive late.
    const quiet = onProgress('scan:progress', (d) => (done = d))
    await scan.run(() => api.Scan(request))
    quiet()
  }

  // Results of another birth must not stay, but saving and renaming change nothing.
  // svelte-ignore state_referenced_locally
  let owner = app.key
  $effect(() => {
    if (app.key === owner) return
    owner = app.key
    untrack(() => scan.drop())
  })
  // Nobody could stop it any more.
  onDestroy(() => scan.drop())

  // The names of today, also in the file.
  function send(r: ScanResult) {
    app.exporter.open({
      report: 'scan', a: birth, b: null, at: null,
      scan: { ...r, request: { ...r.request, natal: birth }, natal: { ...r.natal, birth } },
    })
  }

  const STEP = 200
  let shown = $state(STEP)
  const events = $derived(scan.value?.events ?? [])
  const months = $derived.by(() => {
    const out: { title: string; list: { e: TransitEvent; c: Clock }[] }[] = []
    const z = scan.value?.natal.birth.timezone ?? zone
    for (const e of events.slice(0, shown)) {
      const c = clockAt(e.time, z)
      const title = `${MONTHS[c.month - 1]} ${buddhist(c.year)}`
      if (out.at(-1)?.title !== title) out.push({ title, list: [] })
      out.at(-1)!.list.push({ e, c })
    }
    return out
  })
  const percent = $derived(Math.round(done * 100))
</script>

<section class="tile">
  <h2>ค้นหาวันที่ดาวย้ายราศีหรือพักร</h2>
  <div class="period">
    <div><p class="part">ตั้งแต่</p><DateFields label="วันเริ่ม" value={from} disabled={scan.busy} bind:problem={fromProblem} onchange={(c) => (from = { ...c, hour: 0, minute: 0 })} /></div>
    <div><p class="part">ถึง</p><DateFields label="วันสิ้นสุด" value={to} disabled={scan.busy} bind:problem={toProblem} onchange={(c) => (to = { ...c, hour: 23, minute: 59 })} /></div>
  </div>
  <div class="row spans">
    {#each spans as [text, unit, n] (text)}
      <button class="pill quiet" disabled={scan.busy || !!fromProblem} onclick={() => (to = { ...step(from, unit, n), hour: 23, minute: 59 })}>{text}</button>
    {/each}
  </div>
  <fieldset disabled={scan.busy}>
    <legend class="part">ดาวที่ค้นหา</legend>
    <div class="row">
      {#each PLANETS as b (b)}
        <label class="pick"><input type="checkbox" value={b} bind:group={bodies} /><span>{app.names.numerals[b]} {app.names.bodies[b]}</span></label>
      {/each}
    </div>
    {#if bodies.includes('Moon')}<p class="mute small moon">ดาวจันทร์ย้ายราศีทุกสองวันครึ่ง ผลลัพธ์จะยาวขึ้นมาก</p>{/if}
  </fieldset>
  <div class="row go">
    {#if scan.busy}
      <button class="pill" disabled={scan.stopping} onclick={() => scan.stop()}>{scan.stopping ? 'กำลังหยุด…' : 'ยกเลิก'}</button>
      <div class="progress" role="progressbar" aria-label="ความคืบหน้า" aria-valuemin="0" aria-valuemax="100" aria-valuenow={percent}><span style:width="{percent}%"></span></div>
      <span>{percent}%</span>
    {:else}
      <button class="pill main" disabled={!!wrong} onclick={start}>เริ่มค้นหา</button>
      {#if wrong}<p class="wrong" role="status">{wrong}</p>{/if}
      {#if scan.cancelled && !wrong}<p class="mute" role="status">ยกเลิกแล้ว</p>{/if}
    {/if}
  </div>
</section>

<Problem text={scan.error} retry={start} />
<Problem text={scan.stopError} />

{#if scan.value}
  {const r = $derived(scan.value)}
  <section class="tile">
    <div class="title">
      <div role="status">
        <h2>พบ {events.length.toLocaleString('en')} เหตุการณ์</h2>
        <p class="mute">{shortDate(clockAt(r.request.from, r.natal.birth.timezone))} ถึง {shortDate(clockAt(r.request.to, r.natal.birth.timezone))} เรือนนับจากลัคนากำเนิด</p>
      </div>
      <button class="pill main" onclick={() => send(r)}>ส่งออก</button>
    </div>
    {#if !events.length}<p class="none">ไม่พบเหตุการณ์ในช่วงเวลานี้ ลองขยายช่วงเวลาหรือเลือกดาวเพิ่ม</p>{/if}
    {#each months as m (m.title)}
      <h3>{m.title}</h3>
      <ul>
        {#each m.list as { e, c } (e.time + e.body + e.kind)}
          <li>
            <span class="date"><b>{shortDate(c).replace(/ \d+$/, '')}</b> <span class="mute">{time(c)}</span></span>
            <span class="num out" aria-hidden="true">{app.names.numerals[e.body]}</span>
            <span class="what">
              <b>{eventText(e, app.names)}</b>
              <span class="mute">เรือน{app.names.houses[e.transit.house - 1]}{#each byOrb(e.aspects) as a (a.b)}{' '}<span class="nowrap">{aspectName(a.angle)}{app.names.bodies[a.b]} {degrees(a.orb)}</span>{/each}</span>
            </span>
            <button class="link small" onclick={() => onshow(e.time)} aria-label="ดูดาวจร {eventText(e, app.names)} {shortDate(c)}">ดูบนจักร</button>
          </li>
        {/each}
      </ul>
    {/each}
    {#if events.length > shown}
      <button class="pill" onclick={() => (shown += STEP)}>แสดงเพิ่ม (เหลือ {(events.length - shown).toLocaleString('en')})</button>
    {/if}
  </section>
{/if}

<style>
  .period { display: flex; flex-wrap: wrap; gap: 20px 48px; }
  .part { font-weight: 600; margin-bottom: 4px; padding: 0; }
  .spans { margin: 14px 0 24px; }
  .pick { position: relative; cursor: pointer; }
  .pick input { position: absolute; inset: 0; opacity: 0; margin: 0; cursor: pointer; }
  .pick span { display: grid; place-items: center; min-height: 44px; padding: 0 18px; border-radius: 99px; box-shadow: inset 0 0 0 1px var(--edge); }
  .pick input:checked + span { background: var(--ink); color: var(--panel); font-weight: 600; box-shadow: none; }
  .pick input:focus-visible + span { outline: 3px solid var(--ink); outline-offset: 3px; }
  fieldset .row { margin-top: 6px; }
  fieldset:disabled .pick { opacity: 0.6; }
  .moon { margin-top: 10px; }
  .go { margin-top: 24px; gap: 14px; min-height: 48px; }
  .go .wrong { margin: 0; }
  .progress { flex: 1 1 200px; height: 14px; border-radius: 99px; background: var(--bg); overflow: hidden; }
  .progress span { display: block; height: 100%; border-radius: 99px; background: var(--ink); transition: width 0.15s; }
  .title { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 14px; }
  .title h2 { margin-bottom: 4px; }
  .none { margin-top: 18px; }
  h3 { margin: 28px 0 6px; }
  li { display: grid; grid-template-columns: 150px 28px minmax(0, 1fr) auto; gap: 4px 16px; align-items: start; padding: 12px 0; border-bottom: 1px solid var(--line); }
  li b { font-weight: 600; }
  .what > * { display: block; }
  .nowrap { white-space: nowrap; margin-left: 10px; }
  ul + .pill { margin-top: 20px; }
</style>
