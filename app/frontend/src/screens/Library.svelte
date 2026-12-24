<script lang="ts">
  import { untrack } from 'svelte'
  import { api, messageOf } from '../lib/api'
  import { app } from '../lib/app.svelte'
  import { Task } from '../lib/task.svelte'
  import { personName } from '../lib/text'
  import { birthLine } from '../lib/time'
  import type { BirthData, ImportResult } from '../lib/types'
  import Dialog from '../components/Dialog.svelte'
  import LibraryTrouble from '../components/LibraryTrouble.svelte'
  import Problem from '../components/Problem.svelte'

  let timer: ReturnType<typeof setTimeout> | undefined
  $effect(() => {
    if (app.screen === 'library') look()
  })
  function look() {
    void app.checkLibrary() // a file that cannot be written still shows its people
    void app.loadPeople()
  }
  function type() {
    clearTimeout(timer)
    timer = setTimeout(() => app.loadPeople(), 150)
  }

  let doomed = $state.raw<BirthData | null>(null)
  let deleting = $state(false)
  let deleteError = $state('')

  async function remove() {
    if (!doomed || deleting) return
    deleting = true
    deleteError = ''
    const gone = doomed
    try {
      await app.remove(gone)
      doomed = null
      app.say(`ลบ ${personName(gone)} แล้ว`)
    } catch (e) {
      deleteError = messageOf(e)
      look()
    } finally {
      deleting = false
    }
  }

  const files = new Task<string[]>()
  const imported = new Task<ImportResult>()
  async function bring(path: string) {
    if (imported.busy) return
    if (await imported.run(() => api.ImportOld(path))) void app.loadPeople()
    else void app.checkLibrary()
  }

  // What was brought in before is not in a new library.
  $effect(() => {
    if (app.kept) untrack(() => imported.reset())
  })

  const people = $derived(app.people.value)
</script>

<section class="head">
  <div>
    <h1>คลังดวง</h1>
    <p class="lead">{people ? (app.search.trim() ? `พบ ${people.length} ดวง` : `บันทึกไว้ ${people.length} ดวง`) : app.people.error ? 'อ่านรายชื่อไม่ได้' : 'กำลังอ่านรายชื่อ…'}</p>
  </div>
  <button class="pill main" onclick={() => { app.startNew(); app.go('natal') }}>ดวงใหม่</button>
</section>

<LibraryTrouble retry={look} />

<section class="tile">
  <label class="label">ค้นหาชื่อหรือสถานที่
    <input class="fld" type="search" autocomplete="off" bind:value={app.search} oninput={type} data-field="search" />
  </label>
  <div class="after"><Problem text={app.trouble ? '' : app.people.error} retry={look} /></div>
  {#if people?.length}
    <ul class={{ busy: app.people.busy }}>
      {#each people as b (b.id)}
        <li>
          <button type="button" class="open" onclick={() => app.open(b)}>
            <b>{personName(b)}</b>
            <span class="mute">{birthLine(b)} <span class="whole">{b.place}</span></span>
          </button>
          <div class="row">
            <button type="button" class="pill quiet" onclick={() => app.open(b, true)} aria-label="แก้ไข {personName(b)}">แก้ไข</button>
            <button type="button" class="pill quiet" onclick={() => { deleteError = ''; doomed = b }} aria-label="ลบ {personName(b)}">ลบ</button>
          </div>
        </li>
      {/each}
    </ul>
  {:else if people}
    <p class="mute none">{app.search.trim() ? 'ไม่พบดวงที่ตรงกับคำค้น' : 'ยังไม่มีดวงที่บันทึกไว้ คำนวณดวงแล้วกดบันทึก ดวงจะมาอยู่ที่นี่'}</p>
  {/if}
</section>

<section class="tile">
  <h2>นำเข้าจากโปรแกรมเดิม</h2>
  <p class="mute">โปรแกรมจะอ่านและคัดลอกรายชื่อมาเท่านั้น ข้อมูลในโปรแกรมเดิมไม่ถูกแก้ไข</p>
  <div class="import">
    {#if !files.value}
      <button class="pill" disabled={files.busy} onclick={() => files.run(() => api.OldDatabases())}>{files.busy ? 'กำลังค้นหา…' : 'ค้นหาข้อมูลเดิมในเครื่องนี้'}</button>
    {:else if !files.value.length}
      <p>ไม่พบข้อมูลของโปรแกรมเดิมในเครื่องนี้</p>
      <button class="pill" disabled={files.busy} onclick={() => files.run(() => api.OldDatabases())}>ค้นหาอีกครั้ง</button>
    {:else}
      {#each files.value as path (path)}
        <div class="file">
          <span>{path}</span>
          <button class="pill main" disabled={imported.busy} onclick={() => bring(path)}>{imported.busy ? 'กำลังนำเข้า…' : 'นำเข้า'}</button>
        </div>
      {/each}
    {/if}
    <Problem text={files.error || imported.error} />
  </div>
  {#if imported.value}
    {const r = $derived(imported.value)}
    <div class="result" role="status">
      <dl class="counts">
        <div><dt>นำเข้าแล้ว</dt><dd>{r.imported}</dd></div>
        <div><dt>มีอยู่แล้ว</dt><dd>{r.present}</dd></div>
        <div><dt>ข้าม</dt><dd>{r.skipped?.length ?? 0}</dd></div>
        <div><dt>ปรับข้อมูล</dt><dd>{r.adjusted?.length ?? 0}</dd></div>
      </dl>
      {#each [['ข้ามเพราะข้อมูลใช้ไม่ได้', r.skipped], ['นำเข้าแล้วแต่ปรับข้อมูล ควรตรวจอีกครั้ง', r.adjusted]] as const as [title, list] (title)}
        {#if list?.length}
          <h3>{title}</h3>
          <ul class="notes">{#each list as n, i (i)}<li><b>{n.name.trim() || `ลำดับ ${n.id} ไม่มีชื่อ`}</b> <span class="mute">{n.reason}</span></li>{/each}</ul>
        {/if}
      {/each}
    </div>
  {/if}
</section>

{#if doomed}
  <Dialog title="ลบดวงนี้หรือไม่" locked={deleting} onclose={() => (doomed = null)}>
    <p><b>{personName(doomed)}</b></p>
    <p class="mute">{birthLine(doomed)}</p>
    <p class="gone">ลบแล้วเรียกคืนไม่ได้</p>
    <Problem text={deleteError} />
    <div class="row end">
      <button class="pill quiet" disabled={deleting} onclick={() => (doomed = null)}>ยกเลิก</button>
      <button class="pill main" disabled={deleting} onclick={remove}>{deleting ? 'กำลังลบ…' : 'ลบดวง'}</button>
    </div>
  </Dialog>
{/if}

<style>
  .after:not(:empty) { margin-top: 14px; }
  ul { margin-top: 8px; }
  li { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 20px; padding: 10px 0; border-bottom: 1px solid var(--line); }
  li:last-child { border-bottom: 0; padding-bottom: 0; }
  .open { flex: 1 1 380px; min-width: 0; padding: 6px 12px; margin-left: -12px; text-align: left; border-radius: 12px; }
  .open:hover { background: var(--bg); }
  .open b { display: block; font-size: 19px; font-weight: 600; overflow-wrap: anywhere; }
  .none { margin-top: 18px; }
  .import { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; margin-top: 18px; }
  .file { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; width: 100%; }
  .file span { min-width: 0; overflow-wrap: anywhere; }
  .result { margin-top: 24px; }
  .result h3 { margin-top: 20px; }
  .counts { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 12px; }
  .counts > div { padding: 14px 18px; border-radius: 16px; background: var(--bg); }
  .counts dt { font-size: 14px; color: var(--mute); }
  .counts dd { font-size: 28px; font-weight: 600; line-height: 1.25; }
  .notes li { justify-content: flex-start; }
  .gone { margin: 14px 0; }
  .end { justify-content: flex-end; margin-top: 20px; }
</style>
