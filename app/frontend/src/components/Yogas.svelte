<script lang="ts">
  import { app } from '../lib/app.svelte'
  import type { Yoga } from '../lib/types'

  let { yogas }: { yogas: Yoga[] | null } = $props()
</script>

{#if yogas?.length}
  <ul>
    {#each yogas as y, i (i)}
      <li>
        <div class="row">
          <h3>{y.name}</h3>
          <span class="chip {y.good ? 'strong' : ''}">{y.good ? 'ส่งเสริม' : 'ควรระวัง'}</span>
        </div>
        <p>{y.description}</p>
        <p class="mute small">
          {#if y.bodies?.length}{y.bodies.map((b) => app.names.bodies[b]).join(' ')}{/if}
          {#if app.names.houses[y.house - 1]}เรือน{app.names.houses[y.house - 1]}{/if}
        </p>
      </li>
    {/each}
  </ul>
{:else}
  <p class="mute">ไม่พบโยคในจักรนี้</p>
{/if}

<style>
  li { padding: 14px 0; border-bottom: 1px solid var(--line); }
  li:first-child { padding-top: 0; }
  li:last-child { border-bottom: 0; padding-bottom: 0; }
</style>
