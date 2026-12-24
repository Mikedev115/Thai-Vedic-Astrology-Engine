<script module lang="ts">
  import type { ExportOptions, Format, Report } from '../lib/types'

  // Choices last until the program closes.
  let lastFormat: Format = 'pdf'
  let lastOptions: ExportOptions | null = null
</script>

<script lang="ts">
  import { tick, untrack } from 'svelte'
  import { api, messageOf } from '../lib/api'
  import { app } from '../lib/app.svelte'
  import type { Exportable } from '../lib/exporter.svelte'
  import Dialog from './Dialog.svelte'
  import Problem from './Problem.svelte'
  import Segmented from './Segmented.svelte'

  let { what }: { what: Exportable } = $props()
  const { job } = app.exporter

  const titles: Record<Report, string> = {
    natal: 'ส่งออกดวงกำเนิด', compare: 'ส่งออกดวงสมพงษ์', transit: 'ส่งออกดาวจร', scan: 'ส่งออกเหตุการณ์ดาวจร',
  }
  const sectionNames: Record<string, string> = {
    basicInfo: 'ข้อมูลเกิด', wheels: 'จักรราศี', planetTable: 'ตำแหน่งดาว', score: 'คะแนนสมพงษ์',
    yogas: 'โยค', aspects: 'มุมสัมพันธ์', dasha: 'มหาทศา', taksa: 'ทักษา',
  }
  const columnNames: Record<string, string> = {
    D1: 'ราศี', degrees: 'องศา', D3: 'ตรียางค์', D9: 'นวางค์', nakshatra: 'นักษัตร ฤกษ์ บาท',
    house: 'เรือน', lordship: 'เจ้าเรือน', dignity: 'มาตรฐาน',
  }
  /** The sections each report has; see app/internal/export/reports.go. */
  const has: Record<Report, string[]> = {
    natal: ['basicInfo', 'wheels', 'planetTable', 'yogas', 'aspects', 'dasha', 'taksa'],
    compare: ['basicInfo', 'wheels', 'score', 'planetTable', 'aspects'],
    transit: ['basicInfo', 'wheels', 'planetTable', 'aspects', 'dasha', 'taksa'],
    scan: ['basicInfo', 'wheels', 'planetTable'],
  }
  const report = $derived(what.report)
  const formats = $derived<{ value: Format; text: string }[]>([
    { value: 'pdf', text: 'PDF' }, { value: 'md', text: 'Markdown' }, { value: 'json', text: 'JSON' },
    ...(report === 'scan' ? [{ value: 'ics' as Format, text: 'ปฏิทิน (ICS)' }] : []),
  ])

  let format = $state<Format>(untrack(() => (lastFormat === 'ics' && what.report !== 'scan' ? 'pdf' : lastFormat)))
  let options = $state<ExportOptions | null>(lastOptions ? { ...lastOptions } : null)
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
  }

  async function run() {
    if (job.busy || !options || empty) return // a double click exports once
    lastFormat = format
    lastOptions = $state.snapshot(options)
    opening = ''
    const request = { ...what, format, options: $state.snapshot(options) }
    await job.run(() => api.Export(request))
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

<Dialog title={titles[report]} locked={job.busy} onclose={() => app.exporter.close()}>
  <div class="form">
    <div>
      <p class="part">รูปแบบไฟล์</p>
      <Segmented label="รูปแบบไฟล์" options={formats} bind:value={format} disabled={job.busy} />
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

    <div class="outcome" bind:this={area} tabindex="-1" role="status">
      {#if job.busy}
        <p>กำลังส่งออก… เลือกที่เก็บไฟล์ในหน้าต่างที่เปิดขึ้น{format === 'pdf' ? ' ไฟล์ PDF ที่ยาวมากอาจใช้เวลาเกือบหนึ่งนาที' : ''}</p>
      {:else if path}
        <div class="done">
          <p><b>ส่งออกเรียบร้อย</b></p>
          <p class="path">{path}</p>
          <div class="row">
            <button type="button" class="pill" onclick={() => show(() => api.OpenFile(path))}>เปิดไฟล์</button>
            <button type="button" class="pill" onclick={() => show(() => api.ShowInFolder(path))}>แสดงในโฟลเดอร์</button>
          </div>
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
</Dialog>

<style>
  .form { display: flex; flex-direction: column; gap: 20px; }
  .part, legend { font-weight: 600; margin-bottom: 8px; padding: 0; }
  .checks { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 2px 16px; }
  .checks label { display: flex; align-items: center; gap: 10px; min-height: 36px; cursor: pointer; }
  .checks input { width: 20px; height: 20px; margin: 0; flex: none; }
  .done { padding: 16px 18px; border-radius: 16px; background: var(--bg); }
  .outcome { scroll-margin-bottom: 96px; } /* the height of the buttons that stay below */
  .path { margin: 4px 0 14px; overflow-wrap: anywhere; }
  .done .pill { background: var(--panel); }
  /* Always in reach, also when a low window makes the dialog scroll. */
  .end { position: sticky; bottom: calc(-1 * clamp(20px, 3vw, 36px)); justify-content: flex-end; margin: 0 -8px calc(-1 * clamp(20px, 3vw, 36px)); padding: 12px 8px 20px; background: var(--panel); }
</style>
