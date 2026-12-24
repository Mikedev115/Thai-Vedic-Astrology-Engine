<script lang="ts">
  import { app } from '../lib/app.svelte'
  import { BORIWAN, KALAKINI, TAKSA_GRID } from '../lib/taksa'
  import type { TaksaPlace } from '../lib/types'

  // The nine-cell table: บริวาร is filled, กาลกิณี is outlined.
  let { places, centre, suffix = '' }: { places: TaksaPlace[]; centre: string; suffix?: string } = $props()
  const placeOf = $derived(new Map(places.map((p) => [p.body, p.name])))
</script>

<div class="grid" role="list" aria-label="ตารางทักษา">
  {#each TAKSA_GRID as body, i (i)}
    {#if body}
      {const place = $derived(placeOf.get(body))}
      <div class={{ on: place === BORIWAN, bad: place === KALAKINI }} role="listitem" data-place={place}>
        <div class="numeral" aria-hidden="true">{app.names.numerals[body]}</div>
        <div><span class="sr">{app.names.bodies[body]} </span>{place}{suffix}</div>
      </div>
    {:else}
      <div role="listitem" class="centre">{centre}</div>
    {/if}
  {/each}
</div>

<style>
  /* Fills a tile that is stretched beside a taller one. */
  .grid { flex: 1; display: grid; max-height: 540px; grid-auto-rows: 1fr; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
  .grid > div { padding: 14px 6px; border-radius: 16px; text-align: center; background: var(--bg); align-content: center; }
  .numeral { font-size: 30px; font-weight: 600; line-height: 1.25; }
  .grid > .on { background: var(--ink); color: var(--panel); }
  .grid > .bad { background: none; box-shadow: inset 0 0 0 2px var(--ink); }
  .grid > .centre { display: grid; place-items: center; padding: 6px; background: none; font-weight: 600; white-space: pre-line; }
</style>
