<script module lang="ts">
  export type DetailTab = 'planets' | 'houses' | 'aspects' | 'yogas' | 'dasha'
</script>

<script lang="ts">
  import { app, divisions } from '../lib/app.svelte'
  import { buddhist, clockAt, shortDate } from '../lib/time'
  import type { ChartView, Mark } from '../lib/types'
  import Aspects from '../components/Aspects.svelte'
  import Num from '../components/Num.svelte'
  import Periods, { type Period } from '../components/Periods.svelte'
  import Segmented from '../components/Segmented.svelte'
  import Yogas from '../components/Yogas.svelte'

  // Everything about a birth, on a page of its own. The dial tells of one body at a time.
  let { view, tab = $bindable() }: { view: ChartView; tab: DetailTab } = $props()
  const tabs: { value: DetailTab; text: string }[] = [
    { value: 'planets', text: 'ดาว' }, { value: 'houses', text: 'เรือน' }, { value: 'aspects', text: 'มุม' }, { value: 'yogas', text: 'โยค' }, { value: 'dasha', text: 'ทศา' },
  ]

  const chart = $derived(view.chart)
  const division = $derived(chart[app.division])
  const table = $derived(view.tables[app.division])
  const tanu = $derived(view.tanuSet)
  /** The planet table, and after it the bodies that only the table of the wheel has. */
  const rows = $derived.by(() => {
    const own = app.division === 'd1' ? view.rows : view.divided[app.division]
    return table.rows.map((t) => {
      const r = own.find((x) => x.body === t.body)
      // ปกติ is told by the table of the wheel alone.
      const marks: Mark[] = r ? [...t.status.filter((m) => !r.marks?.some((x) => x.text === m.text)), ...(r.marks ?? [])] : t.status
      return { ...t, r, marks }
    })
  })
  const inHouse = (house: number) => division.placements.filter((p) => p.house === house).map((p) => p.body)

  const now = Date.now()
  const ms = (t: string) => Date.parse(t)
  const running = (p: { start: string; end: string }) => ms(p.start) <= now && now < ms(p.end)
  const year = (t: string) => buddhist(clockAt(t, chart.birth.timezone).year)
  const dashas = $derived<Period[]>(tab !== 'dasha' ? [] : chart.dashas.map((d) => ({
    body: d.lord, part: (ms(d.end) - ms(d.start)) / 31_557_600_000 / 20, range: `${year(d.start)}–${year(d.end)}`, now: running(d),
    sub: (d.sub ?? []).map((s) => ({ body: s.lord, range: shortDate(clockAt(s.start, chart.birth.timezone)), now: running(s) })),
  })))
  const current = $derived(chart.dashas.find(running))
</script>

<div class="scroll page">
  <div class="sheet">
    <div class="head">
      <Segmented label="รายละเอียด" bind:value={tab} options={tabs} />
      <!-- The periods belong to the birth, not to a wheel. -->
      {#if tab !== 'dasha'}<Segmented label="จักร" bind:value={() => app.division, (d) => (app.leaf = d)} options={divisions} />{/if}
    </div>
    {#key `${tab} ${app.division}`}
      <div class="come">
        {#if tab === 'planets'}
          <div class="across">
            <table>
              <thead><tr>{#each ['ดาว', 'ราศี', 'องศา', 'เรือน', 'สถานะ', 'เจ้าเรือน', 'นักษัตร', 'บาท', 'ฤกษ์', 'ตรียางค์', 'นวางค์'] as h (h)}<th scope="col" class={{ n: h === 'องศา' }}>{h}</th>{/each}</tr></thead>
              <tbody>
                {#each rows as { r, ...t } (t.body)}
                  <tr data-row={t.body}>
                    <th scope="row"><span class="who"><Num body={t.body} />{t.name}</span></th>
                    <td>{t.sign}</td><td class="n">{(r?.degree ?? t.degree) || '–'}</td><td>{t.houseName}</td>
                    <td><span class="chips">
                      {#each t.marks as m (m.text)}<span class="chip {m.tone}" title={m.why}>{m.text}</span>{/each}
                      {#if r?.poison}<span class="chip weak" title={r.poisonWhy}>{r.poison}</span>{/if}
                    </span></td>
                    <td>{r?.lordships?.join(' ') || '–'}</td><td>{r?.nakshatra ?? '–'}</td><td>{r?.pada ?? '–'}</td><td>{r?.rerk ?? '–'}</td><td>{r?.drekkana ?? '–'}</td><td>{r?.navamsa ?? '–'}</td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
          {#if app.division === 'd1'}<p class="none small">ตนุเศษคือ{app.names.bodies[tanu.body]} จาก {tanu.firstCount} × {tanu.secondCount} = {tanu.product} หารด้วย 7 เหลือเศษ {tanu.remainder}</p>{/if}
        {:else if tab === 'houses'}
          <div class="across narrow">
            <table data-houses>
              <thead><tr>{#each ['เรือน', 'ราศี', 'เจ้าเรือน', 'ดาวในเรือน'] as h (h)}<th scope="col">{h}</th>{/each}</tr></thead>
              <tbody>
                {#each table.houses as h (h.house)}
                  <tr>
                    <th scope="row"><span class="no">{h.house}</span>{h.name}</th><td>{h.sign}</td><td>{h.lords.join('/')}</td>
                    <td><span class="chips">{#each inHouse(h.house) as b (b)}<span class="who">{app.names.numerals[b]} {app.names.bodies[b]}</span>{:else}–{/each}</span></td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        {:else if tab === 'aspects'}
          <div class="narrow"><Aspects aspects={division.aspects} label="มุมสัมพันธ์" none="ไม่มีดาวทำมุมกันในระยะที่กำหนด" /></div>
        {:else if tab === 'yogas'}
          {#key division}<Yogas {division} name={divisions.find((d) => d.value === app.division)!.text} />{/key}
        {:else}
          <div class="narrow">
            <div class="part"><h3>มหาทศา{current ? app.names.bodies[current.lord] : ''}</h3></div>
            <Periods list={dashas} inner="ดาวแทรกและวันที่เริ่ม" />
          </div>
        {/if}
      </div>
    {/key}
  </div>
</div>

<style>
  .page { flex: 1; min-height: 0; padding: 8px 28px 32px; }
  .sheet { max-width: 1200px; margin: 0 auto; }
  .head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 10px; margin-bottom: 14px; }
  .narrow { max-width: 760px; }
  .across { overflow-x: auto; scrollbar-width: thin; scrollbar-color: var(--line) transparent; }
  table { width: 100%; border-collapse: collapse; }
  th, td { padding: 7px 10px; border-bottom: 1px solid var(--line); text-align: start; vertical-align: middle; font-weight: 400; white-space: nowrap; }
  thead th { font-size: 12.5px; color: var(--mute); }
  tbody th { font-weight: 500; }
  tbody tr { transition: background 0.15s; }
  tbody tr:hover { background: var(--soft); }
  .n { text-align: end; font-variant-numeric: tabular-nums; }
  .who { display: flex; align-items: center; gap: 10px; }
  .chips { display: flex; flex-wrap: wrap; gap: 4px 6px; min-width: 150px; }
  .chips .who { margin-right: 10px; }
  .no { display: inline-block; width: 26px; color: var(--mute); font-variant-numeric: tabular-nums; }
  @container stage (max-width: 960px) { th, td { padding-inline: 6px; } .chips { min-width: 130px; } }
  @container stage (max-width: 700px) { .page { padding-inline: 14px; } }
</style>
