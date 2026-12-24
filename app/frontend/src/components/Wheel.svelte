<script module lang="ts">
  import { crossLines, petals } from '../lib/geometry'
  const border = petals()
  const CROSS = { r: 128, h: 27 }
  const lines = crossLines(CROSS, 150)
  const GAP = 20
</script>

<script lang="ts">
  import { app } from '../lib/app.svelte'
  import { bodiesIn, spots } from '../lib/geometry'
  import { PLANETS, type Body, type Placement } from '../lib/types'

  // The traditional square-and-cross wheel. Another chart moves the numerals to their new signs.
  let { name, placements }: { name: string; placements: Placement[] } = $props()

  const all: Body[] = ['Lagna', ...PLANETS]
  const at = $derived.by(() => {
    const out = {} as Record<Body, string>
    for (let sign = 1; sign <= 12; sign++) {
      const bodies = bodiesIn(placements, sign)
      spots(CROSS, sign, bodies.length, GAP).forEach((s, i) => {
        out[bodies[i]] = `translate(${150 + s.x}px, ${150 - s.y}px) scale(${s.gap / GAP})`
      })
    }
    return out
  })
  // What the picture says, for a screen reader.
  const words = $derived(placements.map((p) => `${app.names.bodies[p.body]} ${app.names.signs[p.sign - 1]}`).join(', '))
</script>

<svg viewBox="0 0 300 300" role="img" aria-label="{name}: {words}">
  <path class="border" d={border} />
  <circle cx="150" cy="150" r={CROSS.r} />
  <path d={lines} />
  {#each all as body (body)}
    <g style:transform={at[body]} style:opacity={at[body] ? 1 : 0}><text font-size={body === 'Lagna' ? 21 : 25} data-body={body}>{app.names.numerals[body]}</text></g>
  {/each}
</svg>

<style>
  svg { display: block; width: 100%; }
  path, circle { fill: none; stroke: var(--ink); stroke-width: 1.6; }
  .border { stroke: var(--edge); stroke-width: 1; }
  g { transition: transform 0.55s var(--out), opacity 0.3s; }
  text { text-anchor: middle; dominant-baseline: central; font-weight: 700; fill: var(--ink); }
  text[data-body='Lagna'] { fill: var(--lagna); }
  @media (prefers-reduced-motion: reduce) { g { transition: none; } }
</style>
