<script lang="ts">
  import { api } from '../lib/api'
  import { app } from '../lib/app.svelte'
  import { Task } from '../lib/task.svelte'
  import type { ImportResult } from '../lib/types'
  import Dialog from './Dialog.svelte'
  import Problem from './Problem.svelte'

  const files = new Task<string[]>()
  const imported = new Task<ImportResult>()
  const look = () => files.run(() => api.OldDatabases())
  void look()

  async function bring(path: string) {
    if (imported.busy) return
    if (await imported.run(() => api.ImportOld(path))) void app.loadPeople()
    else void app.checkLibrary()
  }
</script>

<Dialog title="นำเข้าจากโปรแกรมเดิม" locked={imported.busy} onclose={() => (app.importing = false)}>
  <p class="mute">โปรแกรมจะอ่านและคัดลอกรายชื่อมาเท่านั้น ข้อมูลในโปรแกรมเดิมไม่ถูกแก้ไข</p>
  <div class="list" role="status">
    {#if files.busy}
      <p>กำลังค้นหาข้อมูลเดิมในเครื่องนี้…</p>
    {:else if files.value && !files.value.length}
      <p>ไม่พบข้อมูลของโปรแกรมเดิมในเครื่องนี้</p>
    {:else}
      {#each files.value ?? [] as path (path)}
        <div class="file">
          <span>{path}</span>
          <button type="button" class="pill main" disabled={imported.busy} onclick={() => bring(path)}>{imported.busy ? 'กำลังนำเข้า…' : 'นำเข้า'}</button>
        </div>
      {/each}
    {/if}
    <Problem text={files.error} retry={look} />
    <Problem text={imported.error} />
    {#if imported.value}
      {const r = $derived(imported.value)}
      <dl class="counts">
        <div><dt>นำเข้าแล้ว</dt><dd>{r.imported}</dd></div>
        <div><dt>มีอยู่แล้ว</dt><dd>{r.present}</dd></div>
        <div><dt>ข้าม</dt><dd>{r.skipped?.length ?? 0}</dd></div>
        <div><dt>ปรับข้อมูล</dt><dd>{r.adjusted?.length ?? 0}</dd></div>
      </dl>
      {#each [['ข้ามเพราะข้อมูลใช้ไม่ได้', r.skipped], ['นำเข้าแล้วแต่ปรับข้อมูล ควรตรวจอีกครั้ง', r.adjusted]] as const as [title, list] (title)}
        {#if list?.length}
          <div>
            <h3>{title}</h3>
            <ul>{#each list as n, i (i)}<li><b>{n.name.trim() || `ลำดับ ${n.id} ไม่มีชื่อ`}</b> <span class="mute">{n.reason}</span></li>{/each}</ul>
          </div>
        {/if}
      {/each}
    {/if}
  </div>
  <div class="row end"><button type="button" class="pill" disabled={imported.busy} onclick={() => (app.importing = false)}>ปิด</button></div>
</Dialog>

<style>
  .list { display: flex; flex-direction: column; gap: 14px; margin-top: 14px; }
  .file { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .file span { overflow-wrap: anywhere; }
  .counts { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
  .counts > div { padding: 8px 12px; border-radius: 10px; background: var(--soft); }
  .counts dt { font-size: 12.5px; color: var(--mute); }
  .counts dd { font-size: 20px; font-weight: 600; }
  li { padding: 4px 0; }
  li b { font-weight: 500; }
  .end { justify-content: flex-end; margin-top: 16px; }
</style>
