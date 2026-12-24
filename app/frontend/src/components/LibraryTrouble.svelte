<script lang="ts">
  import { messageOf } from '../lib/api'
  import { app } from '../lib/app.svelte'
  import type { LibraryStatus } from '../lib/types'
  import Dialog from './Dialog.svelte'
  import Problem from './Problem.svelte'

  // Why the file of saved charts cannot be used, and what to do about it. After a
  // reset it says where the damaged file is.
  let { retry }: { retry: () => void } = $props()

  const texts: Record<Exclude<LibraryStatus['state'], 'ok'>, [string, string]> = {
    damaged: ['ไฟล์คลังดวงเสียหาย', 'โปรแกรมอ่านไฟล์ที่เก็บดวงไว้ไม่ได้ จึงเปิดและบันทึกดวงไม่ได้'],
    locked: ['ไฟล์คลังดวงถูกโปรแกรมอื่นใช้อยู่', 'ปิดโปรแกรมที่กำลังใช้ไฟล์นี้ แล้วลองอีกครั้ง'],
    readonly: ['ไฟล์คลังดวงเขียนไม่ได้', 'บันทึกและลบดวงไม่ได้ ตรวจสิทธิ์ของไฟล์และพื้นที่ว่างในดิสก์ แล้วลองอีกครั้ง'],
    newer: ['ไฟล์คลังดวงมาจากโปรแกรมรุ่นใหม่กว่า', 'อัปเดตโปรแกรมนี้ก่อน จึงจะเปิดดวงที่บันทึกไว้ได้'],
    other: ['เปิดไฟล์คลังดวงไม่ได้', 'ลองอีกครั้ง ถ้ายังไม่ได้ให้ปิดแล้วเปิดโปรแกรมใหม่'],
  }
  const trouble = $derived(app.trouble)
  const [title, advice] = $derived(trouble && trouble.state !== 'ok' ? texts[trouble.state] ?? texts.other : ['', ''])

  let asking = $state(false)
  let working = $state(false)
  let error = $state('')

  async function reset() {
    if (working) return
    working = true
    error = ''
    try {
      await app.resetLibrary()
      asking = false
    } catch (e) {
      error = messageOf(e)
    } finally {
      working = false
    }
  }
</script>

{#if trouble}
  <section class="trouble" role="alert">
    <h2>{title}</h2>
    <p>{advice}</p>
    <p class="mute">การคำนวณดวงและการส่งออกยังใช้ได้ตามปกติ</p>
    <p class="path">{trouble.path}</p>
    <div class="row">
      {#if trouble.state === 'damaged'}
        <button type="button" class="pill main" onclick={() => { error = ''; asking = true }}>เก็บไฟล์เดิมและเริ่มคลังใหม่</button>
      {/if}
      {#if trouble.state === 'newer'}
        <button type="button" class="pill main" onclick={() => app.updater.show()}>อัปเดตโปรแกรม</button>
      {/if}
      <button type="button" class="pill" disabled={app.library.busy || app.saving} onclick={retry}>ลองอีกครั้ง</button>
    </div>
  </section>
{:else if app.kept}
  <section class="trouble" role="status">
    <h2>เริ่มคลังดวงใหม่แล้ว</h2>
    <p>คลังใหม่ว่างเปล่าและบันทึกดวงได้แล้ว ไฟล์เดิมที่เสียหายยังเก็บไว้ที่</p>
    <p class="path">{app.kept}</p>
    <div class="row"><button type="button" class="pill" onclick={() => (app.kept = '')}>ปิดข้อความนี้</button></div>
  </section>
{/if}

{#if asking}
  <Dialog title="เริ่มคลังดวงใหม่หรือไม่" locked={working} onclose={() => (asking = false)}>
    <div class="ask">
      <p>คลังใหม่จะว่างเปล่า ดวงที่เคยบันทึกไว้จะไม่แสดงในโปรแกรม</p>
      <p>ไฟล์ที่เสียหายจะไม่ถูกลบ โปรแกรมเปลี่ยนชื่อไฟล์แล้วเก็บไว้ในโฟลเดอร์เดิม</p>
      {#if trouble}<p class="path">{trouble.path}</p>{/if}
      <Problem text={error} />
      <div class="row end">
        <button type="button" class="pill quiet" disabled={working} onclick={() => (asking = false)}>ยกเลิก</button>
        <button type="button" class="pill main" disabled={working} onclick={reset}>{working ? 'กำลังเริ่มคลังใหม่…' : 'เริ่มคลังใหม่'}</button>
      </div>
    </div>
  </Dialog>
{/if}

<style>
  .trouble { display: flex; flex-direction: column; gap: 8px; margin: 2px 2px 10px; padding: 12px; border-radius: 12px; box-shadow: inset 0 0 0 1.5px var(--ink); font-size: 13px; }
  .trouble h2 { font-size: 14px; }
  .trouble .pill { white-space: normal; padding: 6px 12px; }
  .path { padding: 8px 10px; border-radius: 9px; background: var(--bg); overflow-wrap: anywhere; font-size: 12.5px; }
  .ask { display: flex; flex-direction: column; gap: 10px; }
  .end { justify-content: flex-end; margin-top: 10px; }
</style>
