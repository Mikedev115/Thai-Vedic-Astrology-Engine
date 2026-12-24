<script module lang="ts">
  import type { Body } from '../lib/types'

  export interface Bar {
    body: Body
    years: number
    range: string
    now: boolean
    sub: { body: Body; range: string; now: boolean }[]
  }
</script>

<script lang="ts">
  import { app } from '../lib/app.svelte'

  // Periods of life. Each opens to show the periods inside it.
  let { bars, longest, inner, rangeWidth = 100 }: { bars: Bar[]; longest: number; inner: string; rangeWidth?: number } = $props()
  let open = $state(-1)
  const id = $props.id()
</script>

<ul>
  {#each bars as b, i (i)}
    <li>
      <button class={{ now: b.now }} type="button" aria-expanded={open === i} aria-controls="{id}-{i}" onclick={() => (open = open === i ? -1 : i)}>
        <b aria-hidden="true">{app.names.numerals[b.body]}</b>
        <span>{app.names.bodies[b.body]}{#if b.now}<span class="sr"> ขณะนี้</span>{/if}</span>
        <span class="track" aria-hidden="true"><span style:width="{Math.min(100, (b.years / longest) * 100)}%"></span></span>
        <span class="range" style:min-width="{rangeWidth}px">{b.range}</span>
      </button>
      <div id="{id}-{i}" hidden={open !== i} class="sub">
        <p class="mute small">{inner}</p>
        <dl>
          {#each b.sub as s, k (k)}
            <div class={{ now: s.now }}><dt>{app.names.numerals[s.body]} {app.names.bodies[s.body]}</dt><dd>{s.range}{s.now ? ' ขณะนี้' : ''}</dd></div>
          {/each}
        </dl>
      </div>
    </li>
  {/each}
</ul>

<style>
  ul { display: flex; flex-direction: column; gap: 6px; container-type: inline-size; }
  button {
    display: grid; grid-template-columns: 28px 92px minmax(0, 1fr) auto; align-items: center; gap: 12px;
    width: 100%; min-height: 44px; padding: 0; text-align: left; border-radius: 8px;
  }
  b { font-size: 20px; }
  .track { height: 14px; border-radius: 99px; background: var(--bg); }
  .track > span { display: block; height: 14px; border-radius: 99px; background: var(--line); }
  .now { font-weight: 700; }
  .now .track > span { background: var(--ink); }
  button:hover .track > span { background: var(--edge); }
  button.now:hover .track > span { background: var(--ink); }
  .range { text-align: right; font-variant-numeric: tabular-nums; }
  .sub { padding: 6px 0 14px 40px; }
  dl { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 4px 24px; margin-top: 4px; }
  dl > div { display: flex; justify-content: space-between; gap: 12px; }
  @container (max-width: 420px) {
    button { grid-template-columns: 24px 1fr auto; }
    .track { grid-column: 1 / -1; grid-row: 2; }
  }
</style>
