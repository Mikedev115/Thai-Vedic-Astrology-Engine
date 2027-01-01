<script module lang="ts">
  import type { ExportOptions, Format, Report } from '../lib/types'

  // Choices last until the program closes.
  let lastFormat: Format = 'pdf'
  let lastOptions: ExportOptions | null = null
</script>

<script lang="ts">
  import { tick, untrack } from 'svelte'
  import { android, api, messageOf } from '../lib/api'
  import { app } from '../lib/app.svelte'
  import type { Exportable } from '../lib/exporter.svelte'
  import Dialog from './Dialog.svelte'
  import ExportPreview from './ExportPreview.svelte'
  import Problem from './Problem.svelte'
  import Segmented from './Segmented.svelte'

  let { what }: { what: Exportable } = $props()
  const { job } = app.exporter

  const titles: Record<Report, string> = {
    natal: 'ส่งออกดวงกำเนิด', compare: 'ส่งออกดวงสมพงษ์', transit: 'ส่งออกดาวจร', scan: 'ส่งออกเหตุการณ์ดาวจร',
  }
  const sectionNames: Record<string, string> = {
    basicInfo: 'ข้อมูลเกิด', wheels: 'จักรราศี', planetTable: 'ตำแหน่งดาว', rules: 'เกณฑ์สมพงศ์',
    yogas: 'โยค', aspects: 'มุมสัมพันธ์', dasha: 'มหาทศา', taksa: 'ทักษา',
  }
  const columnNames: Record<string, string> = {
    D1: 'ราศี', degrees: 'องศา', D3: 'ตรียางค์', D9: 'นวางค์', nakshatra: 'นักษัตร ฤกษ์ บาท',
    house: 'เรือน', lordship: 'เจ้าเรือน', dignity: 'มาตรฐาน',
  }
  /** The sections each report has; see app/internal/export/reports.go. */
  const has: Record<Report, string[]> = {
    natal: ['basicInfo', 'wheels', 'planetTable', 'yogas', 'aspects', 'dasha', 'taksa'],
    compare: ['basicInfo', 'wheels', 'rules', 'planetTable', 'aspects'],
    transit: ['basicInfo', 'wheels', 'planetTable', 'aspects', 'dasha', 'taksa'],
    scan: ['basicInfo', 'wheels', 'planetTable', 'taksa'],
  }
  const report = $derived(what.report)
  const formats = $derived<{ value: Format; text: string }[]>([
    { value: 'pdf', text: 'PDF' }, { value: 'md', text: 'Markdown' }, { value: 'json', text: 'JSON' },
    ...(report === 'scan' ? [{ value: 'ics' as Format, text: 'ICS' }] : []),
  ])

  let format = $state<Format>(untrack(() => (lastFormat === 'ics' && what.report !== 'scan' ? 'pdf' : lastFormat)))
  let options = $state<ExportOptions | null>(lastOptions ? { ...lastOptions } : null)
  let part = $state('') // the section that was just switched on, for the preview to go to
  let optionsError = $state('')
  let opening = $state('') // why a file could not be opened
  let acting = false
  let area: HTMLElement

  async function load() {
    optionsError = ''
    try {
      const o = await api.ExportOptions()
      options = { ...o, sections: o.sections ?? Object.keys(sectionNames), columns: o.columns ?? Object.keys(columnNames) }
    } catch (e) {
      optionsError = messageOf(e)
    }
  }
  if (!lastOptions) void load()

  const complete = $derived(format === 'json' || format === 'ics')
  const empty = $derived(!complete && report !== 'scan' && !!options?.sections && !has[report].some((s) => options!.sections!.includes(s)))

  function choose(key: 'sections' | 'columns', value: string, on: boolean) {
    const rest = (options![key] ?? []).filter((v) => v !== value)
    options![key] = on ? [...rest, value] : rest
    part = key === 'columns' ? 'planetTable' : on ? value : ''
  }

  const request = $derived(options && { ...what, format, options: $state.snapshot(options) })

  async function run() {
    if (job.busy || !request || empty) return // a double click exports once
    lastFormat = format
    lastOptions = $state.snapshot(options)
    opening = ''
    const sent = request
    await job.run(() => api.Export(sent))
    await focus()
  }

  async function stop() {
    const stopped = job.stop()
    await focus() // the button is switched off
    await stopped
  }

  async function focus() {
    await tick()
    area?.focus({ preventScroll: true })
    area?.scrollIntoView({ block: 'nearest' })
  }

  async function show(action: () => Promise<void>) {
    if (acting) return // a double click opens one window
    acting = true
    opening = ''
    try {
      await action()
    } catch (e) {
      opening = messageOf(e)
    } finally {
      acting = false
    }
  }

  const path = $derived(job.value && !job.value.cancelled ? job.value.path : '')
</script>

{#snippet checks(title: string, all: string[], names: Record<string, string>, key: 'sections' | 'columns')}
  <fieldset disabled={job.busy}>
    <legend>{title}</legend>
    <div class="checks">
      {#each all as value (value)}
        <label><input type="checkbox" {value} checked={options?.[key]?.includes(value)} onchange={(e) => choose(key, value, e.currentTarget.checked)} /> {names[value]}</label>
      {/each}
    </div>
  </fieldset>
{/snippet}

<Dialog title={titles[report]} wide locked={job.busy} onclose={() => app.exporter.close()}>
  <div class="left">
    <div>
      <p class="part">รูปแบบไฟล์</p>
      <Segmented label="รูปแบบไฟล์" options={formats} bind:value={format} disabled={job.busy} wide />
    </div>
    <Problem text={optionsError} retry={load} />
    {#if complete}
      <p class="mute">{format === 'ics' ? 'ไฟล์ปฏิทินมีทุกเหตุการณ์ เปิดได้ใน Google Calendar และ Outlook' : 'ไฟล์ JSON มีข้อมูลครบทุกส่วนเสมอ'}</p>
    {:else if options}
      {@render checks('ส่วนที่ต้องการ', has[report], sectionNames, 'sections')}
      {#if options.sections?.includes('planetTable')}
        {@render checks('คอลัมน์ในตารางดาว', Object.keys(columnNames), columnNames, 'columns')}
      {/if}
      {#if empty}<p class="wrong" role="alert">เลือกอย่างน้อยหนึ่งส่วน</p>{/if}
    {/if}
    {#if android && format === 'pdf'}
      <p class="mute">ไฟล์ PDF จะเปิดหน้าพิมพ์ของ Android เลือก “บันทึกเป็น PDF” แล้วไฟล์จะอยู่ใน Downloads</p>
    {/if}

    <div class="outcome" bind:this={area} tabindex="-1" role="status">
      {#if job.busy}
        {#if android}
          <p>{format === 'pdf' ? 'กำลังเปิดหน้าพิมพ์ของ Android… เลือก “บันทึกเป็น PDF”' : 'กำลังบันทึกไฟล์ลงใน Documents…'}</p>
        {:else}
          <p>กำลังส่งออก… เลือกที่เก็บไฟล์ในหน้าต่างที่เปิดขึ้น{format === 'pdf' ? ' ไฟล์ PDF ที่ยาวมากอาจใช้เวลาเกือบหนึ่งนาที' : ''}</p>
        {/if}
      {:else if path}
        <div class="done">
          <p><b>ส่งออกเรียบร้อย</b></p>
          <p class="path">{path}</p>
          {#if !(android && /\.pdf$/i.test(path))}
            <div class="row">
              <button type="button" class="pill" onclick={() => show(() => api.OpenFile(path))}>{android ? 'แชร์/เปิดไฟล์' : 'เปิดไฟล์'}</button>
              {#if !android}<button type="button" class="pill" onclick={() => show(() => api.ShowInFolder(path))}>แสดงในโฟลเดอร์</button>{/if}
            </div>
          {/if}
          {#if opening}<p class="wrong">{opening}</p>{/if}
        </div>
      {:else if job.cancelled}
        <p class="mute">ยกเลิกการส่งออกแล้ว</p>
      {:else if job.value?.cancelled}
        <p class="mute">ยังไม่ได้ส่งออก เพราะปิดหน้าต่างเลือกที่เก็บไฟล์</p>
      {/if}
      <Problem text={job.error || job.stopError} />
    </div>

    <div class="row end">
      {#if job.busy}
        <button type="button" class="pill quiet" disabled={job.stopping} onclick={stop}>{job.stopping ? 'กำลังหยุด…' : 'ยกเลิก'}</button>
      {:else}
        <button type="button" class="pill quiet" onclick={() => app.exporter.close()}>ปิด</button>
      {/if}
      <button type="button" class="pill main" disabled={job.busy || !options || empty} onclick={run} data-run>
        {job.busy ? 'กำลังส่งออก…' : job.error ? 'ลองอีกครั้ง' : path ? 'ส่งออกอีกไฟล์' : 'ส่งออก'}
      </button>
    </div>
  </div>
  <div class="right">{#if request}<ExportPreview {request} {part} />{/if}</div>
</Dialog>

<style>
  .left {
    grid-area: 2 / 1; display: flex; flex-direction: column; gap: 16px; min-height: 0; margin: 0 0 16px 16px; padding: 0 20px; overflow-y: auto;
    border-radius: 0 0 20px 20px; background: var(--panel); scrollbar-width: thin; scrollbar-color: var(--line) transparent;
  }
  .right { grid-area: 1 / 2 / 3; min-height: 0; }
  .part, legend { font-weight: 600; margin-bottom: 8px; padding: 0; }
  .checks { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2px 12px; }
  .checks label { display: flex; align-items: center; gap: 10px; min-height: 28px; cursor: pointer; }
  .checks input { width: 16px; height: 16px; margin: 0; flex: none; }
  .done { padding: 12px 14px; border-radius: 12px; background: var(--bg); }
  .outcome { scroll-margin-bottom: calc(96px + env(safe-area-inset-bottom)); } /* the height of the buttons that stay below */
  .path { margin: 4px 0 10px; overflow-wrap: anywhere; }
  .done .pill { background: var(--panel); }
  /* Always in reach, also when a low window makes the dialog scroll. */
  .end { position: sticky; bottom: 0; justify-content: flex-end; margin: auto -8px 0; padding: 10px 8px calc(18px + env(safe-area-inset-bottom)); background: var(--panel); }
  @media (max-width: 760px) {
    .left { margin: 0; overflow: visible; }
    .left, .right { grid-area: auto; }
    .checks label { min-height: 44px; }
  }
</style>
