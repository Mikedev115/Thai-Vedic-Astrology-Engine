<script module lang="ts">
  import { petals } from '../lib/geometry'
  const border = petals()
</script>

<script lang="ts">
  import { app } from '../lib/app.svelte'
  import type { Body, Placement } from '../lib/types'
  import Cross from './Cross.svelte'

  let { name, placements, selected = null, max = 300 }: {
    name: string; placements: Placement[]; selected?: Body | null; max?: number
  } = $props()

  // What the picture says, for a screen reader.
  const words = $derived(placements.map((p) => `${app.names.bodies[p.body]} ${app.names.signs[p.sign - 1]}`).join(', '))
</script>

<figure style:max-width="{max}px">
  <svg viewBox="0 0 300 300" role="img" aria-label="{name}: {words}">
    <path d={border} fill="none" stroke="var(--mute)" stroke-width="1.2" />
    <Cross c={150} r={128} h={27} size={21} gap={19} {placements} {selected} />
  </svg>
  <figcaption>{name}</figcaption>
</figure>

<style>
  figure { flex: 1 1 220px; min-width: 0; text-align: center; }
  svg { display: block; width: 100%; }
  figcaption { margin-top: 6px; font-weight: 600; overflow-wrap: anywhere; }
</style>
