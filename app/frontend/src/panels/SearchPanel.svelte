<script lang="ts">
  import { app } from '../lib/app.svelte'
  import { aspectName, byOrb, degrees, eventText } from '../lib/text'
  import { MONTHS, buddhist, clockAt, shortDate, time, type Clock, type Unit } from '../lib/time'
  import { PLANETS, type ScanResult, type TransitEvent } from '../lib/types'
  import DateWheels from '../components/DateWheels.svelte'
  import Icon from '../components/Icon.svelte'
  import Num from '../components/Num.svelte'
  import Popover from '../components/Popover.svelte'
  import Problem from '../components/Problem.svelte'

  const { search, sky } = app
  const { scan } = search
  const spans: [string, Unit, number][] = [['3 เดือน', 'month', 3], ['1 ปี', 'year', 1], ['5 ปี', 'year', 5], ['10 ปี', 'year', 10]]
  const wrong = $derived(search.wrong(sky.zone))
  const run = () => search.run(app.companion, sky.zone)
  const percent = $derived(Math.round(search.done * 100))

  const events = $derived(scan.value?.events ?? [])
  const months = $derived.by(() => {
    const out: { title: string; list: { e: TransitEvent; c: Clock }[] }[] = []
    for (const e of events.slice(0, search.shown)) {
      const c = clockAt(e.time, search.zone)
      const title = `${MONTHS[c.month - 1]} ${buddhist(c.year)}`
      if (out.at(-1)?.title !== title) out.push({ title, list: [] })
      out.at(-1)!.list.push({ e, c })
    }
    return out
  })

  // The names of today, also in the file.
  function send(r: ScanResult) {
    const birth = app.birth!
    app.exporter.open({
      report: 'scan', a: birth, b: null, at: null,
      scan: { ...r, request: { ...r.request, natal: birth }, natal: { ...r.natal, birth } },
    })
  }
</script>

{#snippet day(label: string, value: Clock, set: (c: Clock) => void)}
  <Popover disabled={scan.busy} title={label} align="end">
    {#snippet button()}<span class="mute">{label}</span> <span class="tab">{shortDate(value)}</span>{/snippet}
    {#snippet children()}<div class="date"><DateWheels {label} {value} onchange={set} /></div>{/snippet}
  </Popover>
{/snippet}

{#if search.from && search.to}
  <div class="form">
    <h3>ค้นหาวันที่ดาวย้ายราศีหรือพักร</h3>
    <div class="row">
      {@render day('ตั้งแต่', search.from, (c) => (search.from = c))}
      {@render day('ถึง', search.to, (c) => (search.to = c))}
    </div>
    <div class="row">
      {#each spans as [text, unit, n] (text)}
        <button type="button" class="pill span" disabled={scan.busy} onclick={() => search.span(unit, n)}>{text}</button>
      {/each}
    </div>
    <fieldset disabled={scan.busy}>
      <legend class="label">ดาวที่ค้นหา</legend>
      <div class="bodies">
        {#each PLANETS as b (b)}
          <label title={app.names.bodies[b]}><input type="checkbox" value={b} bind:group={search.bodies} aria-label={app.names.bodies[b]} /><span aria-hidden="true">{app.names.numerals[b]}</span></label>
        {/each}
      </div>
      {#if search.bodies.includes('Moon')}<p class="mute small">ดาวจันทร์ย้ายราศีทุกสองวันครึ่ง ผลลัพธ์จะยาวขึ้นมาก</p>{/if}
    </fieldset>
    <div class="go">
      {#if scan.busy}
        <div class="progress" role="progressbar" aria-label="ความคืบหน้า" aria-valuemin="0" aria-valuemax="100" aria-valuenow={percent}><span style:transform="scaleX({search.done})"></span></div>
        <span class="tab">{percent}%</span>
        <button type="button" class="pill" disabled={scan.stopping} onclick={() => scan.stop()}>{scan.stopping ? 'กำลังหยุด…' : 'ยกเลิก'}</button>
      {:else}
        <button type="button" class="pill main" disabled={!!wrong} onclick={run}>เริ่มค้นหา</button>
        {#if wrong}<p class="wrong" role="status">{wrong}</p>{:else if scan.cancelled}<p class="mute" role="status">ยกเลิกแล้ว</p>{/if}
      {/if}
    </div>
    <Problem text={scan.error} retry={run} />
    <Problem text={scan.stopError} />
  </div>
{/if}

<div class="results">
  {#if scan.value}
    {const r = $derived(scan.value)}
    <div class="part">
      <div role="status">
        <h2>พบ {events.length.toLocaleString('en')} เหตุการณ์</h2>
        <p class="small mute">{shortDate(clockAt(r.request.from, search.zone))} ถึง {shortDate(clockAt(r.request.to, search.zone))}</p>
      </div>
      {#if app.companion}<button type="button" class="pill" onclick={() => send(r)}>ส่งออก</button>{/if}
    </div>
    {#if !app.companion}<p class="small mute note">เทียบกับดวงก่อนค้นหา จึงจะเห็นเรือนกับมุม และส่งออกได้</p>{/if}
    {#if !events.length}<p class="none">ไม่พบเหตุการณ์ในช่วงเวลานี้ ลองขยายช่วงเวลาหรือเลือกดาวเพิ่ม</p>{/if}
    {#each months as m (m.title)}
      <section>
        <div class="part"><h3>{m.title}</h3></div>
        {#each m.list as { e, c } (e.time + e.body + e.kind)}
          <button type="button" class="item found" onclick={() => sky.goTo(Date.parse(e.time))} aria-label="ดูบนจักร {eventText(e, app.names)} {shortDate(c)}">
            <b class="tab">{c.day}</b><Num body={e.body} />
            <span>{eventText(e, app.names)}</span>
            <span class="under tab">{time(c)}{#if e.transit.house}{' '}เรือน{app.names.houses[e.transit.house - 1]}{/if}{#each byOrb(e.aspects) as a (a.b)}<span>{aspectName(a.angle)}{app.names.bodies[a.b]} {degrees(a.orb)}</span>{/each}</span>
          </button>
        {/each}
      </section>
    {/each}
    {#if events.length > search.shown}
      <button type="button" class="pill more" onclick={() => search.more()}><Icon name="down" />แสดงเพิ่ม (เหลือ {(events.length - search.shown).toLocaleString('en')})</button>
    {/if}
  {:else}
    <p class="none">{scan.busy ? 'กำลังค้นหา…' : 'เลือกช่วงวันที่และดาว แล้วกดเริ่มค้นหา ผลจะแสดงตรงนี้'}</p>
  {/if}
</div>

<style>
  .form { display: flex; flex-direction: column; gap: 10px; padding: 6px 8px 14px; }
  .results { border-top: 1px solid var(--line); padding-top: 6px; }
  .date { width: 250px; }
  .span { flex: 1; padding: 0 4px; }
  .bodies { display: grid; grid-template-columns: repeat(10, 1fr); gap: 3px; margin-top: 5px; }
  .bodies label { position: relative; cursor: pointer; }
  .bodies input { position: absolute; inset: 0; margin: 0; opacity: 0; cursor: pointer; }
  .bodies span { display: grid; place-items: center; height: 34px; padding-bottom: 5px; border-radius: 8px; font-size: 22px; font-weight: 700; line-height: 1; color: var(--mute); transition: background 0.15s, color 0.15s; }
  .bodies label:hover span { color: var(--ink); }
  .bodies input:checked + span { background: var(--soft); color: var(--ink); box-shadow: inset 0 0 0 1.5px var(--ink); }
  .bodies input:focus-visible + span { outline: 2px solid var(--ink); outline-offset: 2px; }
  .go { display: flex; align-items: center; gap: 10px; min-height: 32px; }
  .go .wrong { margin: 0; }
  .progress { flex: 1; height: 6px; border-radius: 99px; background: var(--soft); overflow: hidden; }
  .progress span { display: block; height: 100%; border-radius: 99px; background: var(--ink); transform-origin: left; transition: transform 0.15s; }
  .note { padding: 0 8px; }
  .found { grid-template-columns: 22px 26px minmax(0, 1fr); }
  .found > .under { grid-column: 3; gap: 0 8px; }
  .found > :global(.num) { grid-row: auto !important; }
  .more { width: 100%; margin-top: 10px; }
  @media (max-width: 760px) {
    .bodies span { height: 44px; }
  }
</style>
