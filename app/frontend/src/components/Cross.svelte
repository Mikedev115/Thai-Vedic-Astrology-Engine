<script lang="ts">
  import { app } from '../lib/app.svelte'
  import { bodiesIn, crossLines, spots, type Cross } from '../lib/geometry'
  import type { Body, Placement } from '../lib/types'

  // The traditional Thai square-and-cross wheel, drawn inside an <svg>.
  let { c, r, h, size, gap, placements, selected = null }: Cross & {
    c: number; size: number; gap: number; placements: Placement[]; selected?: Body | null
  } = $props()

  const marks = $derived(
    Array.from({ length: 12 }, (_, i) => {
      const bodies = bodiesIn(placements, i + 1)
      return spots({ r, h }, i + 1, bodies.length, gap).map((s, k) => ({
        body: bodies[k], x: c + s.x, y: c - s.y, font: (size * s.gap) / gap, half: s.gap / 2,
      }))
    }).flat(),
  )
</script>

<circle cx={c} cy={c} {r} fill="var(--panel)" stroke="var(--ink)" stroke-width="2" />
<path d={crossLines({ r, h }, c)} fill="none" stroke="var(--ink)" stroke-width="1.5" />
{#each marks as m (m.body)}
  {#if m.body === selected}
    <circle cx={m.x} cy={m.y} r={m.half} fill={m.body === 'Lagna' ? 'var(--ink)' : 'var(--line)'} />
  {:else if m.body === 'Lagna'}
    <circle cx={m.x} cy={m.y} r={m.half} fill="var(--ink)" />
  {/if}
  <text
    x={m.x} y={m.y + (m.body === 'Lagna' ? 1 : 0)} text-anchor="middle" dominant-baseline="central"
    font-size={m.body === 'Lagna' ? m.font * 0.72 : m.font} font-weight={m.body === 'Lagna' ? 700 : 600}
    fill={m.body === 'Lagna' ? 'var(--panel)' : 'var(--ink)'} data-body={m.body}>{app.names.numerals[m.body]}</text>
{/each}
