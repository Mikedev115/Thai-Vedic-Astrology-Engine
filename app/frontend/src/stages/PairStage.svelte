<script lang="ts">
  import { app, divisions } from '../lib/app.svelte'
  import { personName } from '../lib/text'
  import { birthLine } from '../lib/time'
  import type { Placement } from '../lib/types'
  import Problem from '../components/Problem.svelte'
  import Segmented from '../components/Segmented.svelte'
  import Wheel from '../components/Wheel.svelte'

  let { names }: { names: [string, string] } = $props()
  const { pair } = app
  const { result } = pair
  const people = $derived(pair.people)
  /** The rules that are read on the wheel on screen; null before there are two people. */
  const rules = $derived(result.value?.rules.filter((r) => r.division === pair.division) ?? null)
  const empty: Placement[] = []
  const division = $derived(divisions.find((d) => d.value === pair.division)!.text)
</script>

<div class="body scroll">
  <Segmented label="จักรของทั้งสองคน" bind:value={pair.division} options={divisions} />
  <div class="duo">
    {#each [0, 1] as const as side (side)}
      {const person = $derived(people[side])}
      {const view = $derived(pair.view(side))}
      <div class="side" style:order={side * 2} data-side={side}>
        <div class={['wheel', { busy: pair.busy, vacant: !view }]}><Wheel name="{division} {names[side] || 'ยังไม่ได้เลือก'}" placements={view?.chart[pair.division].placements ?? empty} /></div>
        {#if person}<h2 class="cut">{names[side] || personName(person)}</h2>
        {:else}<button type="button" class="pill" onclick={() => app.browse(side)} data-opener={side}>เลือกคนที่ {side + 1}</button>{/if}
        <p class="mute small">{person ? birthLine(person) : ''}</p>
        <p class="gone small" role="status">{#if pair.gone[side]}<b>{pair.gone[side]}</b> ถูกลบออกจากคลังแล้ว เลือกคนใหม่{/if}</p>
      </div>
    {/each}
    <ul class={['rules', { busy: result.busy }]} style:order="1" aria-label="เกณฑ์ใน{division}">
      {#each rules ?? [] as r (r.key)}
        <li class={r.met ? 'met' : 'mute'}><b>{r.name}</b><span class="small">{r.met ? r.text : 'ไม่เข้าเกณฑ์'}</span></li>
      {:else}
        {#if rules}<li class="mute small">ยังไม่พบเกณฑ์จากตำราไทยสำหรับจักรนี้</li>{/if}
      {/each}
    </ul>
  </div>

  <Problem text={pair.error} retry={() => pair.compare()} />
</div>

<style>
  .body { flex: 1; min-height: 0; display: grid; align-content: safe center; justify-items: center; gap: 12px; padding: 0 20px 12px; }
  .duo { display: grid; grid-template-columns: minmax(0, 1fr) 130px minmax(0, 1fr); align-items: start; gap: 8px; width: 100%; max-width: 1040px; }
  .side, .rules { text-align: center; text-wrap: balance; }
  .wheel { width: min(100%, calc(100cqh - 280px)); margin: 0 auto 8px; }
  .vacant { opacity: 0.45; }
  h2 { font-size: 15px; }
  .gone:not(:empty) { margin-top: 6px; }
  .rules { align-self: center; display: grid; gap: 14px; padding: 0 0 60px; margin: 0; list-style: none; }
  .rules b { display: block; font-weight: 500; }
  .rules .met b { font-weight: 700; }
  @media (max-width: 760px) { .duo { grid-template-columns: 1fr 1fr; } .rules { grid-column: 1 / -1; order: 3 !important; padding: 0; } }
</style>
