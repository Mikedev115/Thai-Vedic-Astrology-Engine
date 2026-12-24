<script lang="ts">
  import { app } from '../lib/app.svelte'
  import type { WheelTable } from '../lib/types'
  import Num from './Num.svelte'

  // One wheel in words: every body with the lords of its house and its standard,
  // and the sign and lords of the twelve houses.
  let { table, title }: { table: WheelTable; title: string } = $props()
</script>

<div class="part"><h3>{title}</h3></div>
<ul aria-label="ดาวใน{title}">
  {#each table.rows as r (r.body)}
    <li class={['item', { on: app.selected === r.body }]} data-wheel-row={r.body}>
      <Num body={r.body} /><b>{r.name}</b><span class="end">{r.sign} {r.degree}</span>
      <span class="under">
        <span class="whole">ภพ {r.house} {r.houseName}</span><span class="whole">เจ้าเรือน {r.lords.join('/')}</span>
        {#each r.status as m, i (i)}<span class="chip {m.tone}">{m.text}</span>{/each}{#if r.poison}<span class="chip weak">{r.poison}</span>{/if}
      </span>
    </li>
  {/each}
</ul>
<div class="part"><h3>ภพและเจ้าเรือน</h3></div>
<table data-houses>
  <thead><tr><th scope="col">ภพ</th><th scope="col">ราศี</th><th scope="col">เจ้าเรือน</th></tr></thead>
  <tbody>
    {#each table.houses as h (h.house)}
      <tr><th scope="row"><span class="no">{h.house}</span>{h.name}</th><td>{h.sign}</td><td>{h.lords.join('/')}</td></tr>
    {/each}
  </tbody>
</table>

<style>
  .whole { white-space: nowrap; }
  table { width: 100%; border-collapse: collapse; }
  th, td { padding: 5px 8px; border-bottom: 1px solid var(--line); text-align: start; font-weight: 400; }
  thead th { font-size: 12.5px; color: var(--mute); }
  tbody th { font-weight: 500; }
  tr:last-child > * { border-bottom: 0; }
  .no { display: inline-block; width: 24px; color: var(--mute); font-variant-numeric: tabular-nums; }
</style>
