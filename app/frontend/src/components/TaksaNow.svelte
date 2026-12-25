<script lang="ts">
  import { app } from '../lib/app.svelte'
  import { BORIWAN, KALAKINI, TAKSA_GRID, ageSpan, taksaAt } from '../lib/taksa'
  import type { ChartView, Taksa } from '../lib/types'
  import Num from './Num.svelte'

  // The Taksa of the person at the moment of the sky: the natal place
  // of every planet and the one it has in that year of life.
  let { view, taksa }: { view: ChartView; taksa: Taksa } = $props()
  const { sky } = app
  const birth = $derived(view.chart.birth)
  const now = $derived(taksaAt(taksa, birth, sky.t))
  /** A planet chosen on the dial or in the list stands out here too. Ketu and Uranus have no place. */
  const chosen = $derived(app.selected && now?.natal.has(app.selected) ? app.selected : null)
</script>

<section aria-label="ทักษาของวันที่เลือก" data-taksa>
  <div class="part"><h3>ทักษา{#if now}{' '}อายุย่าง {now.age}{/if}</h3>{#if now}<span class="small mute tab">{ageSpan(birth, now.age)}</span>{/if}</div>
  {#if now}
    <div class="grid" role="list">
      {#each TAKSA_GRID as body, i (i)}
        {#if body}
          {const moving = $derived(now.moving.get(body))}
          <div class={['cell', { top: moving === BORIWAN, bad: moving === KALAKINI, dim: chosen && chosen !== body }]} role="listitem" data-seat={body}>
            <Num {body} />
            <span><span class="sr">{app.names.bodies[body]} ภูมิจร </span><b>{moving}</b><span class="sr"> ภูมิเดิม </span><span class="natal">{now.natal.get(body)}</span></span>
          </div>
        {:else}
          <div class="key" aria-hidden="true"><b>ภูมิจร</b><span class="natal">ภูมิเดิม</span></div>
        {/if}
      {/each}
    </div>
  {:else}
    <p class="none">{sky.t < Date.parse(view.chart.moment) ? 'วันที่เลือกอยู่ก่อนวันเกิด จึงยังไม่มีทักษา' : `ทักษามีถึงอายุย่าง ${taksa.ages.length}`}</p>
  {/if}
</section>

<style>
  section { margin-top: 8px; border-top: 1px solid var(--line); }
  .grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px; padding: 2px 8px 8px; }
  .cell { display: flex; align-items: center; gap: 6px; min-height: 46px; padding: 4px 6px; border-radius: 9px; background: var(--bg); transition: opacity 0.15s; }
  .cell b, .natal, .key b { display: block; font-size: 12.5px; line-height: 1.4; }
  .cell b, .key b { font-weight: 600; }
  .natal { color: var(--mute); }
  .top { background: var(--ink); color: var(--panel); }
  .top .natal { color: inherit; }
  .bad { background: none; box-shadow: inset 0 0 0 1.6px var(--ink); }
  .dim { opacity: 0.35; }
  .key { display: grid; place-content: center; text-align: center; }
  .part { flex-wrap: wrap; gap: 0 8px; }
  .part > * { white-space: nowrap; }
</style>
