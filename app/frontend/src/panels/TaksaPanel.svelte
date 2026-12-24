<script module lang="ts">
  export type TaksaTab = 'places' | 'periods' | 'name'
</script>

<script lang="ts">
  import { app } from '../lib/app.svelte'
  import { KALAKINI, yearPlaces } from '../lib/taksa'
  import { birthClock, birthdayAfter, clockAt, fullYears } from '../lib/time'
  import type { ChartView } from '../lib/types'
  import Num from '../components/Num.svelte'
  import Periods, { type Period } from '../components/Periods.svelte'
  import Problem from '../components/Problem.svelte'

  let { view, tab }: { view: ChartView; tab: TaksaTab } = $props()
  const desk = app.taksa
  const birth = $derived(view.chart.birth)
  const taksa = $derived(view.chart.taksa!)
  const reading = $derived(taksa.ages.find((a) => a.age === desk.age))
  const places = $derived(reading ? yearPlaces(taksa, reading) : taksa.places)
  /** The place that is open; it stays open while the age moves. */
  let open = $state('')
  const id = $props.id()
  /** The first two words of a meaning are enough to know the place by. */
  const brief = (meaning: string) => meaning.split(' ').slice(0, 2).join(' ')

  const periods = $derived.by<Period[]>(() => {
    if (tab !== 'periods') return []
    const c = clockAt(Date.now(), birth.timezone)
    const lived = fullYears(birthClock(birth), c)
    const last = birthdayAfter(birthClock(birth), lived)
    const days = (Date.UTC(c.year, c.month - 1, c.day) - Date.UTC(last.year, last.month - 1, last.day)) / 86_400_000
    const now = lived + Math.min(0.999, Math.max(0, days / 365.25))
    const at = (x: number) => `${Math.floor(x + 1e-9)} ปี ${Math.floor(((x + 1e-9) % 1) * 12)} เดือน`
    return view.lifePeriods.map((p) => ({
      body: p.body, part: (p.endAge - p.startAge) / 21, now: p.startAge <= now && now < p.endAge,
      range: `อายุ ${p.startAge}–${p.endAge}`,
      sub: (p.sub ?? []).map((s) => ({ body: s.body, range: at(s.startAge), now: s.startAge <= now && now < s.endAge })),
    }))
  })

  /** Every written sign of the name with its place; marks that Taksa does not count have none. */
  const tiles = $derived.by(() => {
    const vowels = taksa.places.find((p) => p.letters.includes('อ'))?.name ?? ''
    return [...(desk.check.value?.name ?? '')].flatMap((sign) => {
      const place = taksa.places.find((p) => p.letters.includes(sign))?.name ?? (/[ะ-ูเ-ๅ]/.test(sign) ? vowels : '')
      return place ? [{ sign: /[ัิ-ู]/.test(sign) ? `◌${sign}` : sign, place }] : []
    })
  })
</script>

{#if tab === 'places'}
  <ul>
    {#each places as p (p.name)}
      <li>
        <button type="button" class="item" data-row={p.name} aria-expanded={open === p.name} aria-controls="{id}-{p.name}" onclick={() => (open = open === p.name ? '' : p.name)}>
          <Num body={p.body} /><b>{p.name}{reading ? 'จร' : ''}</b>
          <span class="brief small mute">{brief(p.meaning)}</span>
        </button>
        <div id="{id}-{p.name}" class={['fold', { open: open === p.name }]}>
          <div>
            <p class="small mute">{p.meaning}</p>
            <p class="letters"><span class="sr">อักษร </span>{p.letters.join(' ')}</p>
          </div>
        </div>
      </li>
    {/each}
  </ul>
{:else if tab === 'periods'}
  <div class="part"><h3>ทักษาเสวยอายุ</h3></div>
  <Periods list={periods} inner="ดาวแทรกและอายุที่เริ่ม" />
{:else}
  <div class="check">
    <label class="label">ชื่อที่ต้องการตรวจ
      <input class="fld" type="text" autocomplete="off" spellcheck="false" maxlength="200" value={desk.name} oninput={(e) => desk.type(e.currentTarget.value)} data-field="check-name" />
    </label>
    <Problem text={desk.check.error} retry={() => desk.look()} />
    {#if desk.check.value}
      {const n = $derived(desk.check.value)}
      <div class="tiles" aria-hidden="true">
        {#each tiles as t, i (i + t.sign + t.place)}<div class={['come', { bad: t.place === KALAKINI }]}><b>{t.sign}</b><span>{t.place}</span></div>{/each}
      </div>
      <div class={['verdict', { busy: desk.check.busy }]} aria-live="polite">
        <h2>{n.hasKalakini ? `มีอักษรกาลกิณี ${n.places.find((p) => p.name === KALAKINI)?.letters?.join(' ')}` : 'ไม่มีอักษรกาลกิณี'}</h2>
        {#if n.firstConsonant}<p>พยัญชนะแรก {n.firstConsonant} อยู่ในภูมิ{n.firstPlace}</p>{/if}
      </div>
      <dl>
        {#each n.places as p (p.name)}
          <div class={{ mute: !p.count }}><dt>{p.name}</dt><dd>{p.letters?.length ? p.letters.join(' ') : '–'}</dd><dd class="mute">{p.count ? `${p.count} ตัว` : ''}</dd></div>
        {/each}
      </dl>
      {#if n.unknown?.length}<p class="mute small">ไม่ใช่อักษรไทย จึงไม่ได้นับ: {n.unknown.join(' ')}</p>{/if}
    {:else if !desk.name.trim()}
      <p class="mute">พิมพ์ชื่อเพื่อดูว่าอักษรแต่ละตัวตกภูมิใด</p>
    {/if}
  </div>
{/if}

<style>
  .item { grid-template-columns: 26px 76px minmax(0, 1fr); min-height: 42px; }
  .brief { transition: opacity 0.15s; }
  .item[aria-expanded='true'] .brief { opacity: 0; }
  .fold p { padding: 0 8px 0 44px; }
  .fold .letters { padding-block: 4px 12px; letter-spacing: 0.05em; }
  .check { display: flex; flex-direction: column; gap: 14px; padding: 6px 8px; }
  .tiles { display: flex; flex-wrap: wrap; gap: 5px; }
  .tiles > div { min-width: 38px; padding: 5px 6px 4px; border-radius: 9px; background: var(--soft); text-align: center; }
  .tiles b { display: block; font-size: 19px; line-height: 1.35; font-weight: 600; }
  .tiles span { font-size: 12px; color: var(--mute); }
  .tiles .bad { background: var(--ink); color: var(--panel); }
  .tiles .bad span { color: inherit; }
  dl > div { display: grid; grid-template-columns: 72px minmax(0, 1fr) auto; gap: 10px; padding: 3px 0; }
</style>
