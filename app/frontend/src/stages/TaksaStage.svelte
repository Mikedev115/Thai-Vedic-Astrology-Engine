<script lang="ts">
  import { app } from '../lib/app.svelte'
  import { BORIWAN, KALAKINI, TAKSA_GRID, yearPlaces } from '../lib/taksa'
  import { personName } from '../lib/text'
  import { birthClock, birthLine, birthdayAfter, clockAt, fullYears, shortDate, step } from '../lib/time'
  import Icon from '../components/Icon.svelte'

  // The nine cells. The planets stay, and the places move from cell to cell with the age.
  const desk = app.taksa
  const birth = $derived(app.birth)
  const taksa = $derived(app.view?.chart.taksa)
  const oldest = $derived(taksa?.ages.length ?? 1)
  /** The running age today, in the birth timezone. */
  const present = $derived(birth ? Math.min(oldest, fullYears(birthClock(birth), clockAt(Date.now(), birth.timezone)) + 1) : 1)
  const reading = $derived(taksa?.ages.find((a) => a.age === desk.age))
  const places = $derived(taksa ? (reading ? yearPlaces(taksa, reading) : taksa.places) : [])
  const cell = $derived(new Map(places.map((p) => [p.name, TAKSA_GRID.indexOf(p.body)])))
  const top = $derived(places.find((p) => p.name === BORIWAN)?.body)
  const bad = $derived(places.find((p) => p.name === KALAKINI))
  const span = $derived.by(() => {
    if (!birth || !reading) return ''
    const from = birthdayAfter(birthClock(birth), reading.age - 1)
    const to = step(birthdayAfter(birthClock(birth), reading.age), 'day', -1)
    return `${shortDate(from)} ถึง ${shortDate(to)}`
  })
  const slider = $derived(desk.age || present)
  const move = (by: number) => (desk.age = Math.min(oldest, Math.max(1, slider + by)))
  const at = (i: number) => `--x:${i % 3};--y:${Math.floor(i / 3)}`
</script>

<div class="bar">
  <h1 class="cut">{birth ? personName(birth) : 'ทักษา'}</h1>
  {#if birth}<p class="mute cut">{birthLine(birth)}</p>{/if}
</div>

{#if taksa && birth}
  <div class="body scroll">
    <div class="grid" role="list" aria-label="ตารางทักษา">
      {#each taksa.places as p (p.name)}
        <div class={['place', { on: p.name === BORIWAN, bad: p.name === KALAKINI }]} style={at(cell.get(p.name) ?? 0)} role="listitem" data-place={p.name} data-cell={cell.get(p.name)}>
          <span class="sr">{app.names.bodies[places.find((x) => x.name === p.name)!.body]}</span>{p.name}{reading ? 'จร' : ''}
        </div>
      {/each}
      {#each TAKSA_GRID as body, i (i)}
        {#if body}
          <div class={['planet', { on: body === top }]} style={at(i)} aria-hidden="true"><b>{app.names.numerals[body]}</b><span class="small">{app.names.bodies[body]}</span></div>
        {:else}
          <div class="middle" style={at(i)}>{#if reading}<span class="mute small">อายุย่าง</span><b data-age>{reading.age}</b>{:else}<span class="mute small">เกิด</span><strong>{taksa.birthDayName}</strong>{/if}</div>
        {/if}
      {/each}
    </div>

    <div class="ages">
      <button type="button" class="pill" disabled={!reading} onclick={() => (desk.age = 0)}>ทักษาเดิม</button>
      <button type="button" class="tool" aria-label="อายุน้อยลง 1 ปี" disabled={slider <= 1} onclick={() => move(-1)}><Icon name="back" /></button>
      <input type="range" min="1" max={oldest} value={slider} style:--part="{((slider - 1) / Math.max(1, oldest - 1)) * 100}%" aria-label="อายุย่าง" oninput={(e) => (desk.age = e.currentTarget.valueAsNumber)} data-field="age" />
      <button type="button" class="tool" aria-label="อายุมากขึ้น 1 ปี" disabled={slider >= oldest} onclick={() => move(1)}><Icon name="next" /></button>
      <button type="button" class="pill" disabled={desk.age === present} onclick={() => (desk.age = present)}>อายุปัจจุบัน</button>
    </div>
    <div class="facts" aria-live="polite">
      {#if reading && bad}
        <span>{span}</span>
        <span><span class="mute">ดาวประจำปี</span> {app.names.bodies[reading.body]}</span>
        <span><span class="mute">ตกภูมิเดิม</span> {reading.place}</span>
        <span><span class="mute">กาลกิณีจร</span> {app.names.bodies[bad.body]}</span>
        <span><span class="mute">อักษรที่ควรเลี่ยง</span> {bad.letters.join(' ')}</span>
        {#if reading.centre}<span class="note">ปีนี้ตกกลางตาราง จึงใช้{app.names.bodies[reading.body]}เป็นบริวารจรแทน</span>{/if}
      {:else}
        <span class="mute">เลื่อนแถบเพื่อดูทักษาจรของแต่ละอายุ</span>
        {#if taksa.beforeSunrise}<span class="note">เกิดก่อน 06:00 น. ทักษาจึงนับเป็นวันก่อนหน้า คือ{taksa.birthDayName}</span>{/if}
      {/if}
    </div>
  </div>
{:else}
  <div class="empty">
    <p class="mute">{app.natal.busy ? 'กำลังเปิดดวง…' : 'ทักษานับจากวันเกิด เลือกดวงจากคลังด้านซ้าย หรือกดดวงใหม่'}</p>
    {#if !app.natal.busy}<button type="button" class="pill main" onclick={() => app.startNew()}>ดวงใหม่</button>{/if}
  </div>
{/if}

<style>
  .bar { flex: none; padding: 12px 16px 0; }
  .body { flex: 1; min-height: 0; display: flex; flex-direction: column; padding: 8px 0 12px; }
  .grid { position: relative; flex: none; width: min(540px, calc(100% - 32px), calc(100dvh - 280px)); min-width: 270px; aspect-ratio: 1.06; margin: auto; }
  .grid > * {
    position: absolute; inset: 0 auto auto 0; width: calc((100% - 16px) / 3); height: calc((100% - 16px) / 3); border-radius: 16px;
    transform: translate(calc(var(--x) * (100% + 8px)), calc(var(--y) * (100% + 8px)));
  }
  .place { display: flex; align-items: flex-end; justify-content: center; padding-bottom: 4%; font-weight: 600; background: var(--panel); transition: transform 0.5s var(--out); }
  .place.on { z-index: 1; background: var(--ink); color: var(--panel); }
  .place.bad { background: var(--bg); box-shadow: inset 0 0 0 1.6px var(--ink); }
  .planet { z-index: 2; padding-top: 3.5%; text-align: center; pointer-events: none; transition: color 0.35s; }
  .planet b { display: block; font-size: clamp(30px, 6vh, 46px); line-height: 1.05; font-weight: 700; }
  .planet span { color: var(--mute); transition: color 0.35s; }
  .planet.on, .planet.on span { color: var(--panel); }
  .middle { display: grid; place-content: center; text-align: center; }
  .middle b { font-size: 28px; line-height: 1.1; font-weight: 600; font-variant-numeric: tabular-nums; }
  .middle strong { font-weight: 600; }
  .ages { display: flex; align-items: center; gap: 6px; width: calc(100% - 32px); max-width: 580px; margin: 12px auto 4px; }
  input { flex: 1; appearance: none; height: 24px; margin: 0; background: none; cursor: pointer; border-radius: 6px; }
  input::-webkit-slider-runnable-track { height: 4px; border-radius: 9px; background: linear-gradient(var(--ink) 0 0) 0 / var(--part) 100% no-repeat var(--line); }
  input::-webkit-slider-thumb { appearance: none; width: 18px; height: 18px; margin-top: -7px; border-radius: 50%; background: var(--ink); box-shadow: 0 0 0 4px var(--bg); transition: scale 0.15s; }
  input:active::-webkit-slider-thumb { scale: 1.2; }
  .facts { display: flex; flex-wrap: wrap; justify-content: center; align-content: flex-start; gap: 2px 20px; width: 100%; max-width: 680px; min-height: 62px; margin: 4px auto 0; padding: 0 16px; text-align: center; }
  .note { flex-basis: 100%; }
  .empty { margin: auto; display: grid; justify-items: center; gap: 12px; padding: 16px; text-align: center; }
  @media (prefers-reduced-motion: reduce) { .place { transition: none; } }
</style>
