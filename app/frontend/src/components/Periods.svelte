<script module lang="ts">
  import type { Body } from '../lib/types'

  export interface Period {
    body: Body
    /** Share of the longest one. */
    part: number
    range: string
    now: boolean
    sub: { body: Body; range: string; now: boolean }[]
  }
</script>

<script lang="ts">
  import { app } from '../lib/app.svelte'

  // Periods of life. Each opens to show the periods inside it.
  let { list, inner }: { list: Period[]; inner: string } = $props()
  let open = $state(-1)
  const id = $props.id()
</script>

<ul>
  {#each list as p, i (i)}
    <li>
      <button class={['period', { now: p.now }]} type="button" aria-expanded={open === i} aria-controls="{id}-{i}" onclick={() => (open = open === i ? -1 : i)}>
        <b aria-hidden="true">{app.names.numerals[p.body]}</b>
        <span>{app.names.bodies[p.body]}{#if p.now}<span class="sr"> ขณะนี้</span>{/if}</span>
        <span class="track" aria-hidden="true"><i style:width="{Math.min(100, p.part * 100)}%"></i></span>
        <span class="small tab">{p.range}</span>
      </button>
      <div id="{id}-{i}" class={['fold', { open: open === i }]}>
        <div>
          <p class="small mute">{inner}</p>
          <dl>
            {#each p.sub as s, k (k)}
              <div class={{ now: s.now }}><dt>{app.names.numerals[s.body]} {app.names.bodies[s.body]}</dt><dd class="small tab">{s.range}{s.now ? ' ขณะนี้' : ''}</dd></div>
            {/each}
          </dl>
        </div>
      </div>
    </li>
  {/each}
</ul>

<style>
  .period { display: grid; grid-template-columns: 20px 64px minmax(0, 1fr) auto; align-items: center; gap: 8px; width: 100%; min-height: 34px; padding: 0 8px; border-radius: 9px; transition: background 0.15s; }
  .period:hover { background: var(--soft); }
  b { font-size: 23px; font-weight: 700; line-height: 1; translate: 0 -3px; }
  .track { height: 6px; border-radius: 9px; background: var(--soft); }
  .period:hover .track { background: var(--line); }
  i { display: block; height: 100%; border-radius: 9px; background: var(--edge); }
  .now { font-weight: 600; }
  .now i { background: var(--ink); }
  .fold p { padding: 2px 8px 2px 36px; }
  dl { padding: 0 8px 8px 36px; }
  dl > div { display: flex; justify-content: space-between; gap: 12px; padding: 2px 0; }
</style>
