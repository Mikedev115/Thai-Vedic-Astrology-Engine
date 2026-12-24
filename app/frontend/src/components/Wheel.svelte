<script module lang="ts">
  import type { Body } from '../lib/types'
  import { cellPath, crossLines, petals, polar, signAngle } from '../lib/geometry'
  const border = petals()
  const CROSS = { r: 128, h: 27 }
  const lines = crossLines(CROSS, 150)
  const GAP = 20
  const SIGNS = Array.from({ length: 12 }, (_, i) => i + 1)
  const cells = SIGNS.map((sign) => cellPath(CROSS, sign, 150))
  /** House names stand outside the petals, further out at the sides, where they need width. */
  const outside = SIGNS.map((sign) => polar(signAngle(sign), 158 + 7 * Math.abs(Math.cos((signAngle(sign) * Math.PI) / 180)), 150))

  /** What to point at: bodies, the houses they stand in, and houses that take part through their lords. */
  export interface Focus { bodies: Body[]; houses: number[]; lords: number[] }
</script>

<script lang="ts">
  import { app } from '../lib/app.svelte'
  import { bodiesIn, spots } from '../lib/geometry'
  import { PLANETS, type Placement } from '../lib/types'

  // The traditional square-and-cross wheel. Another chart moves the numerals to their new signs.
  // With a focus it also names the houses, and everything else steps back.
  let { name, placements, focus }: { name: string; placements: Placement[]; focus?: Focus } = $props()
  const lagna = $derived(placements.find((p) => p.body === 'Lagna')?.sign ?? 1)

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

<svg viewBox={focus ? '-22 -22 344 344' : '0 0 300 300'} class={{ focus }} role="img" aria-label="{name}: {words}">
  {#if focus}
    {#each SIGNS as sign (sign)}
      {const house = $derived(((sign - lagna + 12) % 12) + 1)}
      {const [here, lord] = $derived([focus.houses.includes(house), focus.lords.includes(house)])}
      <path class={['cell', { here, lord }]} d={cells[sign - 1]} data-cell={house} />
      <text class={['house', { on: here || lord }]} x={outside[sign - 1][0]} y={outside[sign - 1][1]}>{app.names.houses[house - 1]}</text>
    {/each}
  {/if}
  <path class="border" d={border} />
  <circle cx="150" cy="150" r={CROSS.r} />
  <path d={lines} />
  {#each all as body (body)}
    <g style:transform={at[body]} style:opacity={!at[body] ? 0 : !focus || focus.bodies.includes(body) ? 1 : 0.2}><text font-size={body === 'Lagna' ? 21 : 25} data-body={body}>{app.names.numerals[body]}</text></g>
  {/each}
</svg>

<style>
  svg { display: block; width: 100%; }
  path, circle { fill: none; stroke: var(--ink); stroke-width: 1.6; }
  .border { stroke: var(--edge); stroke-width: 1; }
  .focus { overflow: visible; } /* a long house name at the side */
  .focus path:not(.border), .focus circle { stroke-width: 1.3; }
  .focus .border { stroke-width: 0.7; }
  .focus .cell { fill: var(--ink); stroke: none; opacity: 0; transition: opacity 0.25s; }
  .focus .cell.lord { opacity: 0.055; }
  .focus .cell.here { opacity: 0.15; }
  g { transition: transform 0.55s var(--out), opacity 0.3s; }
  text { text-anchor: middle; dominant-baseline: central; font-weight: 700; fill: var(--ink); }
  text[data-body='Lagna'] { fill: var(--lagna); }
  text.house { font-size: 10px; font-weight: 400; fill: var(--mute); }
  text.house.on { font-weight: 700; fill: var(--ink); }
  @media (prefers-reduced-motion: reduce) { g, .focus .cell { transition: none; } }
</style>
