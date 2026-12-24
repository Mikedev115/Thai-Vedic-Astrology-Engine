<script lang="ts">
  import { untrack } from 'svelte'
  import { app } from '../lib/app.svelte'
  import { Loop, still } from '../lib/motion'
  import type { Side } from '../lib/pair.svelte'
  import { number, personName } from '../lib/text'
  import { birthClock, birthLine, shortDate } from '../lib/time'
  import type { Placement } from '../lib/types'
  import Icon from '../components/Icon.svelte'
  import Popover from '../components/Popover.svelte'
  import Problem from '../components/Problem.svelte'
  import Wheel from '../components/Wheel.svelte'

  let { names }: { names: [string, string] } = $props()
  const { pair } = app
  const { result } = pair
  const people = $derived(pair.people)
  const score = $derived(result.value?.score)
  const notes = ['ฝ่ายชายตามตำรา', 'ฝ่ายหญิงตามตำรา']
  const empty: Placement[] = []

  /** The score counts up to its value. */
  let counted = $state(0)
  let goal = 0
  const count = new Loop((dt) => {
    const left = goal - counted
    counted = Math.abs(left) < 0.4 || still() ? goal : counted + left * (1 - Math.exp(-dt * 9))
    return counted !== goal
  })
  $effect(() => {
    goal = score?.total ?? 0
    untrack(count.wake)
  })
  const shown = $derived(counted === (score?.total ?? 0) ? number(counted) : String(Math.round(counted)))
  /** Points before each heading, so that the bar fills from the left. */
  const before = $derived(score ? score.kootas.map((_, i) => score.kootas.slice(0, i).reduce((n, k) => n + k.max, 0)) : [])
</script>

<div class="bar">
  <div><h1>ดวงสมพงษ์</h1></div>
  <div class="row">
    <button type="button" class="pill" disabled={!people[0] && !people[1]} onclick={() => pair.swap()}><Icon name="swap" />สลับฝ่าย</button>
    <button type="button" class="pill" disabled={!result.value || result.busy}
      onclick={() => app.exporter.open({ report: 'compare', a: people[0]!, b: people[1], at: null, scan: null })}>ส่งออก</button>
  </div>
</div>

<div class="body scroll">
  <div class="duo">
    {#each [0, 1] as const as side (side)}
      {const person = $derived(people[side])}
      {const view = $derived(side ? result.value?.b : result.value?.a)}
      <div class="side" style:order={side * 2} data-side={side}>
        <div class={['wheel', { busy: result.busy, vacant: !view }]}><Wheel name={names[side] || 'ยังไม่ได้เลือก'} placements={view?.chart.d1.placements ?? empty} /></div>
        <Popover kind="slot" align="middle" title="เลือกคนที่ {side + 1}">
          {#snippet button()}<span class="cut">{person ? names[side] || personName(person) : `เลือกคนที่ ${side + 1}`}</span><Icon name="down" />{/snippet}
          {#snippet children(close)}
            <div class="choices">
              <button type="button" onclick={() => { close(); app.editSide(side as Side) }}><b>กรอกเอง</b><Icon name="edit" /></button>
              {#each app.people.value ?? [] as b (b.id)}
                <button type="button" onclick={() => { close(); pair.choose(side as Side, b) }}><span class="cut">{personName(b)}</span><span class="mute small tab">{shortDate(birthClock(b))}</span></button>
              {/each}
            </div>
          {/snippet}
        </Popover>
        <p class="mute small">{person ? birthLine(person) : ''}</p>
        <p class="mute small">{notes[side]}</p>
        <p class="gone small" role="status">{#if pair.gone[side]}<b>{pair.gone[side]}</b> ถูกลบออกจากคลังแล้ว เลือกคนใหม่{/if}</p>
      </div>
    {/each}
    <div class={['score', { vacant: !score }]} style:order="1">
      <b>{score ? shown : '–'}</b><span class="mute">จาก {number(score?.max ?? 36)}</span>
    </div>
  </div>

  <div class="under">
    <Problem text={result.error} retry={() => pair.compare()} />
    {#if score}
      <h2 class="sr">คะแนนสมพงษ์</h2>
      <div class="bars" aria-hidden="true">
        {#each score.kootas as k, i (k.key)}
          <div style:flex-grow={k.max}>
            {#each { length: k.max }, j}<i style:--delay="{(before[i] + j) * 9}ms" style:--part={Math.max(0, Math.min(1, k.score - j))}></i>{/each}
          </div>
        {/each}
      </div>
      <dl>
        {#each score.kootas as k (k.key)}
          <div><dt>{k.name}</dt><dd class="points tab"><b>{number(k.score)}</b> <span class="mute">/ {number(k.max)}</span></dd><dd class="small mute">{k.a || k.b ? `${k.a || '–'} กับ ${k.b || '–'}` : ''}</dd></div>
        {/each}
      </dl>
      <p class="mute small">ลำดับฝ่ายชายและฝ่ายหญิงมีผลเฉพาะคะแนนวรรณะ</p>
    {/if}
  </div>
</div>

<style>
  .bar { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 12px 16px 0; }
  .body { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  .duo { display: grid; grid-template-columns: minmax(0, 1fr) 140px minmax(0, 1fr); align-items: start; gap: 8px; width: 100%; max-width: 820px; margin: auto auto 0; padding: 12px 20px 0; }
  .side, .score { text-align: center; }
  .wheel { width: min(100%, 36vh); margin: 0 auto 8px; }
  .vacant { opacity: 0.45; }
  .side :global(.slot) { display: inline-flex; align-items: center; gap: 6px; max-width: 100%; padding: 5px 10px; border-radius: 9px; font-weight: 600; transition: background 0.15s; }
  .side :global(.slot:hover), .side :global(.slot[aria-expanded='true']) { background: var(--soft); }
  .choices { width: 300px; }
  .choices button { display: flex; align-items: center; justify-content: space-between; gap: 14px; width: 100%; min-height: 32px; padding: 4px 10px; border-radius: 9px; }
  .choices button:hover { background: var(--soft); }
  .choices b { font-weight: 600; }
  .choices .small { white-space: nowrap; }
  .gone:not(:empty) { margin-top: 6px; }
  .score { align-self: center; padding-bottom: 60px; }
  .score b { display: block; font-size: 64px; line-height: 1; font-weight: 600; letter-spacing: -0.04em; font-variant-numeric: tabular-nums; }
  .under { width: 100%; max-width: 820px; margin: 0 auto auto; padding: 16px 24px 24px; }
  .bars { display: flex; gap: 6px; margin-bottom: 12px; }
  .bars > div { display: flex; flex-basis: 0; gap: 2px; }
  .bars i { flex: 1; height: 10px; border-radius: 3px; background: var(--soft); overflow: hidden; }
  .bars i::before { content: ''; display: block; height: 100%; background: var(--ink); transform: scaleX(var(--part)); transform-origin: left; transition: transform 0.35s var(--out) var(--delay); }
  @starting-style { .bars i::before { transform: scaleX(0); } }
  dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 0 28px; margin-bottom: 10px; }
  dl > div { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0 12px; padding: 6px 0; border-bottom: 1px solid var(--line); }
  dd.small { grid-column: 1 / -1; min-height: 18px; }
  .points b { font-weight: 600; }
  @media (max-width: 760px) { .duo { grid-template-columns: 1fr 1fr; } .score { grid-column: 1 / -1; order: 3 !important; padding: 0; } }
  @media (prefers-reduced-motion: reduce) { .bars i::before { transition: none; } }
</style>
