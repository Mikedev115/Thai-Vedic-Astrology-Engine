<script lang="ts">
  import { app } from '../lib/app.svelte'
  import { aspectName, byOrb, degrees } from '../lib/text'
  import type { Aspect, Body } from '../lib/types'
  import Num from './Num.svelte'

  // Aspects, nearest first; with a chosen planet only its own.
  let { aspects, selected = null, none, label }: {
    aspects: Aspect[] | null; selected?: Body | null; none: string; label: string
  } = $props()
  /** The nearest are enough at first: there can be forty. */
  const FEW = 10
  let all = $state(false)
  const list = $derived(byOrb(aspects).filter((a) => !selected || a.a === selected || a.b === selected))
</script>

{#if list.length}
  <ul aria-label={label}>
    {#each all ? list : list.slice(0, FEW) as a (a.a + a.b)}
      <li class="item" data-aspect="{a.a}-{a.b}">
        <Num body={a.a} /><span class="sr">{app.names.bodies[a.a]}</span>
        <b title="{a.angle}°">{aspectName(a.angle)}</b>
        <Num body={a.b} /><span>{app.names.bodies[a.b]}</span>
        <span class="end mute" title="ห่างจากมุมพอดี">{degrees(a.orb)}</span>
      </li>
    {/each}
  </ul>
  {#if list.length > FEW}<button type="button" class="pill" onclick={() => (all = !all)}>{all ? 'แสดงน้อยลง' : `แสดงทั้งหมด ${list.length} มุม`}</button>{/if}
{:else}
  <p class="none">{none}</p>
{/if}

<style>
  .pill { width: calc(100% - 16px); margin: 6px 8px 0; }
  .item { grid-template-columns: 26px 58px 26px minmax(0, 1fr) auto; }
</style>
