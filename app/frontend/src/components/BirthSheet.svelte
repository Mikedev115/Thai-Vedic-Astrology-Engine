<script lang="ts">
  import { tick } from 'svelte'
  import { api } from '../lib/api'
  import { app, type Sheet } from '../lib/app.svelte'
  import { blankForm, check, oldNewYearHint, sameForm } from '../lib/birth'
  import { Task } from '../lib/task.svelte'
  import { birthLine } from '../lib/time'
  import type { ChartView, Placement } from '../lib/types'
  import DateWheels from './DateWheels.svelte'
  import Dialog from './Dialog.svelte'
  import PlacePicker from './PlacePicker.svelte'
  import Problem from './Problem.svelte'
  import Wheel from './Wheel.svelte'

  // Everything about a birth on one sheet. The small wheel shows the chart of what is
  // picked at once, so there is nothing to press before seeing it.
  let { sheet = $bindable() }: { sheet: Sheet } = $props()
  const titles = { new: 'ดวงใหม่', edit: 'แก้ไขข้อมูลเกิด', side: 'กรอกข้อมูลเกิด' }
  let nameField: HTMLInputElement

  const result = $derived(check(sheet.form))
  const birth = $derived(result.birth)
  const seen = new Task<ChartView>()
  let timer: ReturnType<typeof setTimeout> | undefined
  /** The wheel keeps its numerals while something is wrong. */
  let last = $state.raw<Placement[]>([])

  const moment = $derived(birth && JSON.stringify({ ...birth, id: 0, name: '', place: '' }))
  $effect(() => {
    clearTimeout(timer)
    const b = moment && JSON.parse(moment)
    if (!b) return seen.reset()
    timer = setTimeout(async () => {
      const view = await seen.run(() => api.Read(b))
      if (view) last = view.chart.d1.placements
    }, 60)
    return () => clearTimeout(timer)
  })
  const lagna = $derived(seen.value?.rows[0])
  const hint = $derived(oldNewYearHint(sheet.form))
  const busy = $derived(app.natal.busy || app.saving)
  const ready = $derived(!!birth && !seen.error && !busy)

  $effect(() => {
    if (sheet.needName) void tick().then(() => nameField.focus())
  })
  function key(e: KeyboardEvent) {
    if (e.key === 'Enter' && !e.isComposing && ready) void app.finish(sheet.kind !== 'side')
  }
</script>

<Dialog title={titles[sheet.kind]} wide locked={busy} onclose={() => app.closeSheet()}>
  <div class="left">
    <label class="label">ชื่อ
      <!-- svelte-ignore a11y_autofocus -->
      <input class="fld" type="text" autocomplete="off" spellcheck="false" maxlength="200" autofocus bind:this={nameField} bind:value={sheet.form.name} onkeydown={key}
        oninput={() => (sheet.needName = false)} aria-invalid={sheet.needName} aria-describedby={sheet.needName ? 'name-wrong' : undefined} data-field="name" />
    </label>
    {#if sheet.needName}<p class="wrong" id="name-wrong">ใส่ชื่อก่อนบันทึก</p>{/if}
    <p class="label when">วันและเวลาเกิด</p>
    <DateWheels label="วันและเวลาเกิด" withTime value={sheet.form} onchange={(c) => Object.assign(sheet.form, c)} />
    {#if hint}<p class="small mute hint">{hint}</p>{/if}

    <div class="live">
      <div class="wheel"><Wheel name="ราศีจักร" placements={last} /></div>
      <div role="status">
        {#if seen.error}
          <p class="wrong">{seen.error}</p>
        {:else if birth && lagna}
          <h3>ลัคนา{lagna.sign} {lagna.degree}</h3>
          <p class="small mute">{birthLine(birth)} {birth.place}</p>
        {:else if !birth}
          <p class="small mute">เลือกสถานที่เกิดให้ครบก่อน</p>
        {/if}
      </div>
    </div>
    <Problem text={seen.error ? '' : app.natal.error} />

    <div class="row acts">
      {#if sheet.kind === 'new' && !sameForm(sheet.form, blankForm())}
        <button type="button" class="link small clear" onclick={() => { sheet.form = blankForm(); sheet.needName = false }}>ล้าง</button>
      {/if}
      <button type="button" class="pill" disabled={busy} onclick={() => app.closeSheet()}>ยกเลิก</button>
      {#if sheet.kind === 'side'}
        <button type="button" class="pill main" disabled={!ready} onclick={() => app.finish(false)}>ใช้ข้อมูลนี้</button>
      {:else}
        <button type="button" class="pill" disabled={!ready} onclick={() => app.finish(false)}>ดูอย่างเดียว</button>
        <button type="button" class="pill main" disabled={!ready} onclick={() => app.finish(true)}>{sheet.form.id ? 'บันทึกการแก้ไข' : 'บันทึก'}</button>
      {/if}
    </div>
  </div>
  <div class="right"><PlacePicker bind:form={sheet.form} /></div>
</Dialog>

<style>
  .left {
    grid-area: 2 / 1; z-index: 1; display: flex; flex-direction: column; min-height: 0; margin: 0 0 16px 16px; padding: 0 20px 18px; overflow-y: auto;
    border-radius: 0 0 20px 20px; background: var(--panel);
  }
  .when { margin: 12px 0 5px; }
  .hint { margin-top: 6px; }
  .live { flex: 1; display: flex; align-items: center; gap: 14px; min-height: 132px; padding-top: 10px; }
  .wheel { flex: none; width: 124px; }
  .live h3 { font-size: 15px; }
  .acts { justify-content: flex-end; padding-top: 12px; }
  .clear { margin-right: auto; }
  /* The map lies under everything. */
  .right { position: absolute; inset: 0; }
  @media (min-width: 761px) and (min-height: 760px) {
    .live { flex-direction: column; justify-content: center; gap: 18px; text-align: center; }
    .wheel { width: min(300px, 32vh); }
    .live h3 { font-size: 20px; }
  }
  @media (max-width: 760px) {
    .left { margin: 0; overflow: visible; }
    .right { position: static; }
  }
</style>
