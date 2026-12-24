<script lang="ts">
  import { untrack } from 'svelte'
  import { api } from '../lib/api'
  import { Task } from '../lib/task.svelte'
  import type { ExportRequest, Format } from '../lib/types'
  import PageSheets from './PageSheets.svelte'
  import Problem from './Problem.svelte'

  // What the file will look like. It follows every choice; part is the one made last.
  let { request, part }: { request: ExportRequest; part: string } = $props()
  const LINES = 1500 // of a text; a long one would make the window slow

  const seen = new Task<{ format: Format; text: string; part: string }>({ keep: true })
  let timer: ReturnType<typeof setTimeout> | undefined

  function load() {
    const [asked, last] = [request, part]
    void seen.run(async () => ({ format: asked.format, text: await api.ExportPreview(asked), part: last }))
  }
  $effect(() => {
    void request
    clearTimeout(timer)
    timer = setTimeout(load, untrack(() => seen.value) ? 120 : 0)
    return () => clearTimeout(timer)
  })

  const lines = $derived(seen.value && seen.value.format !== 'pdf' ? seen.value.text.split('\n') : [])
</script>

<div class={['preview', { busy: seen.busy && seen.value }]} aria-busy={seen.busy} data-preview={seen.error ? 'error' : seen.value?.format}>
  {#if seen.error}
    <div class="middle"><Problem text={seen.error} retry={load} /></div>
  {:else if !seen.value}
    <p class="middle wait mute" role="status">กำลังเตรียมตัวอย่าง…</p>
  {:else if seen.value.format === 'pdf'}
    <PageSheets html={seen.value.text} part={seen.value.part} />
  {:else}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="text scroll" role="region" aria-label="ตัวอย่างไฟล์" tabindex="0">
      <pre>{lines.slice(0, LINES).join('\n')}</pre>
      {#if lines.length > LINES}<p class="mute">ตัวอย่างแสดง {LINES} บรรทัดแรก ไฟล์จริงมีครบ</p>{/if}
    </div>
  {/if}
</div>

<style>
  .preview { position: relative; height: 100%; }
  .middle { display: grid; place-content: center; height: 100%; padding: 28px; }
  .wait { animation: come 0.2s 0.4s backwards; }
  .text { height: 100%; padding: 28px; }
  .text:focus-visible { outline-offset: -3px; }
  pre {
    max-width: 860px; margin: 0 auto; padding: 24px 28px; border-radius: 6px; background: var(--panel); box-shadow: 0 0 0 1px var(--line);
    font: 12.5px/1.6 Consolas, 'Noto Sans Thai', monospace; white-space: pre-wrap; overflow-wrap: anywhere; user-select: text;
  }
  .text p { margin-top: 16px; text-align: center; }
  @media (max-width: 760px) { .preview, .text { height: auto; } .middle { min-height: 200px; } .text { max-height: 80vh; } }
</style>
