<script lang="ts">
  import { tick } from 'svelte'
  import { ceSuggestion, check, oldNewYearHint, type Draft, type Errors, type Field } from '../lib/birth'
  import { MONTHS } from '../lib/time'
  import type { BirthData } from '../lib/types'
  import PlaceField from './PlaceField.svelte'

  // busy is what the button says while nothing can be typed or sent.
  // A field complains only after it was left once, or after the button was pressed,
  // and stops as soon as it is right.
  let { draft = $bindable(), busy = '', submit, onsubmit }: {
    draft: Draft; busy?: string; submit: string; onsubmit: (b: BirthData) => void
  } = $props()

  const id = $props.id()
  let touched = $state<Partial<Record<Field, boolean>>>({})
  let form: HTMLFormElement
  /** The part with the coordinates. A complaint in it opens it. */
  let more = $state(false)

  const result = $derived(check(draft))
  /** An online place can come without a timezone; then the user has to choose at once. */
  const zoneless = $derived(draft.coords === 'picked' && !draft.timezone.trim())
  const shown = $derived(Object.fromEntries(
    Object.entries(result.errors).filter(([field]) => touched[field as Field] || (zoneless && field === 'timezone')),
  ) as Errors)
  const hidden = $derived(!!(shown.lat || shown.lon || shown.timezone))
  $effect(() => { if (hidden) more = true })
  const ce = $derived(ceSuggestion(draft.year))
  const hint = $derived(oldNewYearHint(draft))
  const zones = Intl.supportedValuesOf('timeZone')

  const leave = (field: Field) => () => { if (draft[field].trim()) touched[field] = true }

  async function send(e: SubmitEvent) {
    e.preventDefault()
    if (busy) return
    if (result.birth) {
      onsubmit(result.birth)
      return
    }
    for (const field of Object.keys(result.errors)) touched[field as Field] = true
    await tick()
    if (hidden) more = true // also when it was closed over the complaint
    await tick()
    form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }

  async function typeCoordinates() {
    more = true
    await tick()
    form.querySelector<HTMLElement>('[data-field=lat]')?.focus()
  }

  function byHand() {
    draft.coords = draft.lat.trim() || draft.lon.trim() ? 'manual' : 'none'
  }
</script>

{#snippet wrong(field: Field)}
  {#if shown[field]}
    <p class="wrong" id="{id}-{field}-wrong">
      {#if field === 'year' && ce}<button type="button" class="link small" onclick={() => (draft.year = String(ce))}>เปลี่ยนเป็น พ.ศ. {ce}</button>{:else}{shown[field]}{/if}
    </p>
  {/if}
{/snippet}

{#snippet text(field: 'name' | 'day' | 'year' | 'hour' | 'minute' | 'lat' | 'lon', label: string, numeric: boolean, placeholder = '')}
  <label class="label" for="{id}-{field}">{label}</label>
  <input id="{id}-{field}" class="fld" type="text" autocomplete="off" inputmode={numeric ? 'numeric' : undefined} {placeholder}
    maxlength={field === 'name' ? 200 : 20} disabled={!!busy} bind:value={draft[field]} onblur={leave(field)} data-field={field}
    oninput={field === 'lat' || field === 'lon' ? byHand : undefined}
    aria-invalid={!!shown[field]} aria-describedby={shown[field] ? `${id}-${field}-wrong` : undefined} />
  {@render wrong(field)}
{/snippet}

<form bind:this={form} onsubmit={send} novalidate>
  <div class="grid">
    <div class="name">{@render text('name', 'ชื่อ', false)}</div>
    <div>{@render text('day', 'วันที่', true)}</div>
    <div class="month">
      <label class="label" for="{id}-month">เดือน</label>
      <select id="{id}-month" class="fld" disabled={!!busy} bind:value={draft.month} onblur={leave('month')} data-field="month"
        aria-invalid={!!shown.month} aria-describedby={shown.month ? `${id}-month-wrong` : undefined}>
        <option value="" disabled>เลือกเดือน</option>
        {#each MONTHS as m, i (m)}<option value={String(i + 1)}>{m}</option>{/each}
      </select>
      {@render wrong('month')}
    </div>
    <div>{@render text('year', 'ปี พ.ศ.', true)}</div>
    <div class="half">{@render text('hour', 'ชั่วโมง (0–23)', true)}</div>
    <div class="half">{@render text('minute', 'นาที', true)}</div>
    <div class="where">
      <PlaceField bind:draft error={shown.place ?? ''} disabled={!!busy} onleave={leave('place')} onmanual={typeCoordinates} />
    </div>
  </div>

  {#if hint}<p class="mute small hint">{hint}</p>{/if}

  <details bind:open={more}>
    <summary>พิกัดและเขตเวลา <span class="mute small">{draft.coords === 'none' ? 'ใส่เองได้เมื่อไม่พบสถานที่' : `${draft.lat}, ${draft.lon} ${draft.timezone}`}</span></summary>
    <div class="grid coords">
      <div>{@render text('lat', 'ละติจูด', false, 'เช่น 13.7563')}</div>
      <div>{@render text('lon', 'ลองจิจูด', false, 'เช่น 100.5018')}</div>
      <div>
        <label class="label" for="{id}-timezone">เขตเวลา</label>
        <input id="{id}-timezone" class="fld" type="text" autocomplete="off" spellcheck="false" list="{id}-zones" disabled={!!busy}
          bind:value={draft.timezone} onblur={() => (touched.timezone = true)} data-field="timezone"
          aria-invalid={!!shown.timezone} aria-describedby={shown.timezone ? `${id}-timezone-wrong` : undefined} />
        <datalist id="{id}-zones">{#each zones as z (z)}<option value={z}></option>{/each}</datalist>
        {@render wrong('timezone')}
      </div>
    </div>
  </details>

  <!-- Pressing must not blur a field first: its message could move the button away from the pointer. -->
  <button class="pill main" disabled={!!busy} onmousedown={(e) => e.preventDefault()}>{busy || submit}</button>
</form>

<style>
  form { display: flex; flex-direction: column; align-items: stretch; gap: 12px; }
  .grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 4px 14px; align-items: start; }
  /* Every field keeps a line for its message, so nothing jumps. */
  .grid > div { min-height: 104px; }
  .grid > div { grid-column: span 2; min-width: 0; }
  .grid > .name { grid-column: span 6; }
  .grid > .where { grid-column: span 8; }
  .grid > .month { grid-column: span 2; }
  .coords { margin-top: 14px; }
  .coords > div { grid-column: span 4; }
  summary { cursor: pointer; font-weight: 600; width: fit-content; }
  summary .small { font-weight: 400; margin-left: 8px; }
  .pill { align-self: flex-start; min-height: 48px; }
  form { container-type: inline-size; }
  @container (max-width: 760px) {
    .grid > div, .grid > .month { grid-column: span 4; }
    .grid > .half { grid-column: span 6; }
    .grid > .name, .grid > .where { grid-column: 1 / -1; }
  }
</style>
