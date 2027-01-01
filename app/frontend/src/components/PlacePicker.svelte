<script lang="ts">
  import { untrack } from 'svelte'
  import { api, messageOf } from '../lib/api'
  import { check, pick, placeText, type Form } from '../lib/birth'
  import { ABROAD, REGIONS, allPlaces } from '../lib/places'
  import { Task } from '../lib/task.svelte'
  import { BANGKOK } from '../lib/time'
  import type { Place } from '../lib/types'
  import Problem from './Problem.svelte'
  import Segmented from './Segmented.svelte'
  import ThaiMap from './ThaiMap.svelte'

  // Where somebody was born: region, province and district, or a dot on the map. Other
  // places are found on the internet, only when asked, or typed as coordinates.
  let { form = $bindable() }: { form: Form } = $props()
  const id = $props.id()

  type Way = 'thai' | 'abroad' | 'manual'
  const same = (p: Place) => String(p.lat) === form.lat && String(p.lon) === form.lon && p.timezone === form.timezone
  let way = $state<Way>(untrack(() => (form.timezone === BANGKOK ? 'thai' : ABROAD.some(same) ? 'abroad' : 'manual')))
  let places = $state.raw<Place[]>([])
  let failed = $state('')
  let region = $state('')
  let province = $state('')
  /** The map shows the whole region until a province is picked by hand. */
  let close = $state(false)

  async function load() {
    failed = ''
    try {
      places = await allPlaces()
      if (way !== 'thai') return
      // An older chart can stand a little beside the point of its district.
      const far = (p: Place) => Math.hypot(p.lat - Number(form.lat), p.lon - Number(form.lon))
      const near = places.reduce<Place | null>((a, p) => (far(p) < (a ? far(a) : 0.08) ? p : a), null)
      if (near) province = near.province
      else way = 'manual'
    } catch (e) {
      failed = messageOf(e)
    }
  }
  void load()

  const chosen = $derived(places.find(same) ?? null)
  const provinces = $derived([...new Set(places.map((p) => p.province))].filter((p) => !region || REGIONS[region].includes(p)))
  const districts = $derived(places.filter((p) => p.province === province))
  const errors = $derived(check(form).errors)
  const point = $derived.by(() => {
    const birth = check({ ...form, timezone: form.timezone || BANGKOK }).birth
    return birth && { lat: birth.lat, lon: birth.lon }
  })
  const zones = Intl.supportedValuesOf('timeZone')

  function take(p: Place) {
    pick(form, p)
    if (p.timezone === BANGKOK && p.province in provinceSet) province = p.province
  }
  const provinceSet = $derived(Object.fromEntries(places.map((p) => [p.province, true])))
  function pickProvince(name: string) {
    province = name
    close = true
    take(places.find((p) => p.province === name)!) // the capital district
  }
  function pickDot(p: Place | null) {
    if (!p) return void (close = false)
    if (region && !REGIONS[region].includes(p.province)) region = ''
    way = 'thai'
    query = ''
    found.reset()
    close = true
    take(p)
  }

  /* Searching */
  let query = $state('')
  const text = $derived(query.trim())
  const found = new Task<{ list: Place[]; online: boolean }>()
  let timer: ReturnType<typeof setTimeout> | undefined
  function type() {
    clearTimeout(timer)
    if (!text) return found.reset()
    timer = setTimeout(() => search(false), 120)
  }
  function search(online: boolean) {
    clearTimeout(timer)
    const q = text
    void found.run(async () => ({ list: await (online ? api.PlacesOnline(q) : api.Places(q)), online }))
  }
  function takeFound(p: Place) {
    const thai = places.some((x) => x.lat === p.lat && x.lon === p.lon)
    take(p)
    way = thai ? 'thai' : 'manual'
    region = ''
    close = thai
    query = ''
    found.reset()
  }

  /** Brings the chosen row into view when the list is new. */
  const reveal = (key: string) => (list: HTMLElement) => {
    void key
    void places
    const on = list.querySelector<HTMLElement>('[aria-selected=true]')
    if (on) list.scrollTop = Math.max(0, on.offsetTop - list.clientHeight / 2 + 15)
  }
  /** Up and down go through the rows of a list. */
  function move(e: KeyboardEvent & { currentTarget: HTMLElement }) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    const rows = [...e.currentTarget.querySelectorAll<HTMLElement>('button')]
    const next = rows[rows.indexOf(document.activeElement as HTMLElement) + (e.key === 'ArrowDown' ? 1 : -1)]
    e.preventDefault()
    next?.focus()
  }
</script>

{#snippet options(label: string, key: string, list: { key: string; text: string; more?: string; on: boolean; pick: () => void }[])}
  <div class="scroll list" role="listbox" tabindex="-1" aria-label={label} onkeydown={move} {@attach reveal(key)}>
    {#each list as o (o.key)}
      <button type="button" class="option" role="option" aria-selected={o.on} onclick={o.pick}><span>{o.text}</span>{#if o.more}<span class="small">{o.more}</span>{/if}</button>
    {/each}
  </div>
{/snippet}

<ThaiMap {places} {chosen} {point} province={close && way === 'thai' ? province : ''} within={region && way === 'thai' ? REGIONS[region] : null} onpick={pickDot}
  onhome={() => { region = ''; close = false }} />

<div class="picker">
  <div class="top">
    <h3>สถานที่เกิด</h3>
    <Segmented label="สถานที่เกิดอยู่ที่ใด" bind:value={way} options={[{ value: 'thai', text: 'ไทย' }, { value: 'abroad', text: 'ต่างประเทศ' }, { value: 'manual', text: 'พิกัด' }]}
      onchange={() => { query = ''; found.reset() }} />
  </div>
  <input class="fld" type="search" autocomplete="off" spellcheck="false" placeholder="ค้นหา" aria-label="ค้นหาสถานที่" bind:value={query} oninput={type}
    onkeydown={(e) => { if (e.key === 'Escape' && query) { e.preventDefault(); e.stopPropagation(); query = ''; found.reset() } }} data-field="place-search" />

  {#if text}
    {const answer = $derived(found.value)}
    <div class="results">
      {#if answer?.list.length}
        {@render options('สถานที่ที่พบ', text, answer.list.map((p, i) => ({
          key: String(i), text: placeText(p), more: answer.online ? `${p.lat.toFixed(3)}, ${p.lon.toFixed(3)}` : '', on: false, pick: () => takeFound(p),
        })))}
      {/if}
      <p class="small mute" role="status">
        {#if found.busy}กำลังค้นหา…{:else if answer && !answer.list.length}{answer.online ? 'ไม่พบในอินเทอร์เน็ต ใส่พิกัดเองได้' : 'ไม่พบอำเภอหรือเขตในไทยที่ตรงกับคำนี้'}{/if}
      </p>
      <Problem text={found.error} />
      {#if !answer?.online || found.error}
        <button type="button" class="pill" disabled={found.busy} onclick={() => search(true)}>ค้นหา “{text}” ทางอินเทอร์เน็ต</button>
      {/if}
      {#if answer?.list.length}<p class="small mute">{answer.online ? '© OpenStreetMap contributors' : 'ข้อมูลอำเภอจาก GeoNames'}</p>{/if}
    </div>
  {:else if way === 'thai'}
    <div class="regions" role="group" aria-label="ภาค">
      {#each ['', ...Object.keys(REGIONS)] as r (r)}
        <button type="button" aria-pressed={region === r} onclick={() => { region = r; close = false }}>{r || 'ทั้งหมด'}</button>
      {/each}
    </div>
    <Problem text={failed} retry={load} />
    <div class="columns">
      {@render options('จังหวัด', region + province, provinces.map((p) => ({ key: p, text: p, on: p === province, pick: () => pickProvince(p) })))}
      {@render options('อำเภอหรือเขต', province, districts.map((p) => ({ key: p.name, text: p.name, on: p === chosen, pick: () => take(p) })))}
    </div>
  {:else if way === 'abroad'}
    {@render options('เมืองในต่างประเทศ', way, ABROAD.map((p) => ({
      key: p.name, text: p.name, more: p.province, on: same(p), pick: () => { pick(form, p); form.place = p.name },
    })))}
    <p class="small mute">เมืองอื่นพิมพ์ในช่องค้นหา แล้วค้นหาทางอินเทอร์เน็ต</p>
  {:else}
    <div class="manual">
      <label class="label">ชื่อสถานที่<input class="fld" autocomplete="off" maxlength="200" bind:value={form.place} data-field="place" /></label>
      {#each [['lat', 'ละติจูด', 'เช่น 13.7563'], ['lon', 'ลองจิจูด', 'เช่น 100.5018']] as const as [field, name, example] (field)}
        <div>
          <label class="label" for="{id}-{field}">{name}</label>
          <input id="{id}-{field}" class="fld tab" autocomplete="off" inputmode="decimal" maxlength="20" placeholder={example} bind:value={form[field]} data-field={field}
            aria-invalid={!!errors[field]} aria-describedby={errors[field] ? `${id}-${field}-wrong` : undefined} />
          {#if errors[field]}<p class="wrong" id="{id}-{field}-wrong">{errors[field]}</p>{/if}
        </div>
      {/each}
      <div>
        <label class="label" for="{id}-zone">เขตเวลา</label>
        <select id="{id}-zone" class="fld" bind:value={form.timezone} data-field="timezone" aria-invalid={!!errors.timezone} aria-describedby={errors.timezone ? `${id}-zone-wrong` : undefined}>
          {#if !form.timezone}<option value="" disabled>เลือกเขตเวลา</option>{:else if !zones.includes(form.timezone)}<option>{form.timezone}</option>{/if}
          {#each zones as z (z)}<option>{z}</option>{/each}
        </select>
        {#if errors.timezone}<p class="wrong" id="{id}-zone-wrong">{errors.timezone}</p>{/if}
      </div>
    </div>
  {/if}
</div>

<style>
  .picker {
    position: absolute; inset: 16px 16px 16px auto; width: calc(var(--right) - 16px); display: flex; flex-direction: column; min-height: 0; padding: 14px 16px 12px;
    border-radius: 20px; background: var(--panel);
  }
  .top { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 10px; }
  .top h3 { font-size: 15px; white-space: nowrap; }
  .regions { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 0; margin: 10px 0; }
  .regions button { height: 26px; padding: 0 9px; border-radius: 99px; font-size: 13px; color: var(--mute); transition: background 0.15s, color 0.15s; }
  .regions button:hover { color: var(--ink); }
  .regions [aria-pressed='true'], .regions [aria-pressed='true']:hover { background: var(--ink); color: var(--panel); }
  .columns { flex: 1; min-height: 0; display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr) minmax(0, 1fr); gap: 8px; }
  .list { position: relative; flex: 1; min-height: 0; padding: 2px; }
  .option { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; min-height: 30px; padding: 3px 9px; border-radius: 8px; transition: background 0.12s; }
  .option:hover { background: var(--soft); }
  .option:focus-visible { outline-offset: -2px; }
  .option[aria-selected='true'] { background: var(--ink); color: var(--panel); font-weight: 500; }
  .option[aria-selected='true']:focus-visible { outline: 2px solid var(--edge); outline-offset: 0; }
  .results { flex: 1; min-height: 0; display: flex; flex-direction: column; align-items: flex-start; gap: 8px; margin-top: 10px; }
  .results .list { width: 100%; flex: 0 1 auto; }
  .list + p { padding-top: 8px; }
  .manual { display: grid; align-content: start; gap: 12px; max-width: 320px; margin-top: 16px; }
  @media (max-width: 1150px) { .regions { justify-content: flex-start; } }
  @media (max-width: 760px) {
    .picker { position: static; width: auto; padding: 0 20px 18px; border-radius: 0; }
    .columns { grid-template: 260px / 1fr 1fr; }
    .list { max-height: 260px; }
    .option { min-height: 44px; }
    .regions button { height: 44px; }
    :global(.map) { display: none; }
  }
</style>
