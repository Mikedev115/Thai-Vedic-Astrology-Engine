<script lang="ts">
  import type { Body, PlanetRow } from '../lib/types'

  let { rows, selected, onselect }: {
    rows: PlanetRow[]; selected: Body | null; onselect: (body: Body | null) => void
  } = $props()

  const heads: [string, number][] = [
    ['ดาว', 13], ['ราศี', 7], ['องศา', 7], ['ตรียางค์', 7], ['นวางค์', 7], ['นักษัตร', 10], ['ฤกษ์', 9],
    ['บาท', 4], ['เรือน', 7], ['เจ้าเรือน', 11], ['มาตรฐาน', 18],
  ]
  const toggle = (body: Body) => onselect(selected === body ? null : body)
</script>

<div class="scroll-x">
  <table class="t">
    <thead><tr>{#each heads as [text, width] (text)}<th scope="col" style:width="{width}%">{text}</th>{/each}</tr></thead>
    <tbody>
      {#each rows as r (r.body)}
        <!-- A click anywhere on the row is a shortcut for the button in it. -->
        <tr class={{ on: selected === r.body }} onclick={() => toggle(r.body)} data-row={r.body}>
          <th scope="row">
            <button type="button" class="body" aria-pressed={selected === r.body}
              onclick={(e) => { e.stopPropagation(); toggle(r.body) }}>
              <span class="num" aria-hidden="true">{r.numeral}</span>{r.name}
            </button>
          </th>
          <td>{r.sign}</td><td>{r.degree}</td><td>{r.drekkana}</td><td>{r.navamsa}</td>
          <td>{r.nakshatra}</td><td>{r.rerk}</td><td>{r.pada}</td><td>{r.house}</td>
          <td class="wrap">{#each r.lordships ?? [] as h (h)}<span class="whole">{h}</span>{' '}{:else}–{/each}</td>
          <td class="wrap">
            {#if r.marks?.length}<span class="chips">{#each r.marks as m, i (i)}<span class="chip {m.tone}">{m.text}</span>{/each}</span>{:else}–{/if}
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<style>
  table { min-width: 1080px; }
  .t th, .t td { transition: background 0.12s; }
  tr { cursor: pointer; }
  tbody tr:hover > * { background: color-mix(in srgb, var(--bg) 60%, transparent); }
  tbody tr.on > * { background: var(--bg); }
  tbody tr.on > :first-child { border-radius: 12px 0 0 12px; box-shadow: inset 4px 0 0 var(--ink); }
  tbody tr.on > :last-child { border-radius: 0 12px 12px 0; }
  button { padding: 0; font-weight: 600; }
  .t td.wrap { white-space: normal; }
  thead { cursor: default; }
  /* All eleven columns fit the smallest window. */
  @media (max-width: 1220px) {
    table { min-width: 0; font-size: 15px; }
    .t th, .t td { padding: 11px 4px; }
    .chip { padding: 1px 8px; }
    .body { gap: 7px; }
  }
</style>
