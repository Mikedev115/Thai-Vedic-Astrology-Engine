<script lang="ts">
  import { tick } from 'svelte'
  import icon from '../icon.png'
  import { app } from '../lib/app.svelte'
  import { MAX_YEAR, MIN_YEAR, buddhist } from '../lib/time'
  import Dialog from './Dialog.svelte'
  import Problem from './Problem.svelte'

  const { updater } = app
  const { check, job } = updater
  const info = $derived(check.value)
  const percent = $derived(Math.floor(updater.done * 100))
  let area = $state<HTMLElement>()

  /** Keeps the focus in the dialog when the pressed button is switched off. */
  async function act(work: Promise<void>) {
    await focus()
    await work
    await focus()
  }

  async function focus() {
    await tick()
    area?.focus({ preventScroll: true })
    area?.scrollIntoView({ block: 'nearest' })
  }
</script>

<!-- What the program is, and its updates, in one place. -->
<Dialog title="เกี่ยวกับโปรแกรม" locked={updater.locked} onclose={() => updater.close()}>
  <div class="form">
    <div class="who">
      <img src={icon} alt="" width="56" height="56" />
      <div><b>Astro</b><p class="mute">รุ่น {updater.version}</p></div>
      <button type="button" class="pill" disabled={check.busy || updater.locked} onclick={() => void updater.look()}>ตรวจหารุ่นใหม่</button>
    </div>
    <div class="look" role="status">
      {#if check.busy}
        <p class="mute">กำลังตรวจหารุ่นใหม่…</p>
      {:else if info && !info.version}
        <p><b>ใช้รุ่นล่าสุดแล้ว</b></p>
      {/if}
    </div>
    <Problem text={check.error} retry={() => void updater.look()} />

    {#if info?.version}
      <dl>
        <div><dt>รุ่นที่ใช้อยู่</dt><dd>{info.current}</dd></div>
        <div><dt>รุ่นใหม่</dt><dd><b>{info.version}</b></dd></div>
        {#if info.size}<div><dt>ขนาด</dt><dd>{(info.size / 2 ** 20).toFixed(1)} MB</dd></div>{/if}
      </dl>
      <!-- Above the notes, so that a low window cannot hide it. -->
      {#if app.unsaved && !info.manual && !updater.locked}
        <p class="warn"><b>มีข้อมูลดวงที่ยังไม่ได้บันทึก และจะหายไปเมื่อโปรแกรมเปิดใหม่</b> ถ้าต้องการเก็บไว้ ให้กดภายหลังแล้วบันทึกก่อน</p>
      {/if}
      {#if info.notes}
        <div>
          <h3>มีอะไรใหม่</h3>
          <p class="notes">{info.notes}</p>
        </div>
      {/if}

      <div class="outcome" bind:this={area} tabindex="-1">
        {#if updater.locked}
          <p role="status">{updater.installing || job.value ? 'กำลังติดตั้ง โปรแกรมจะปิดแล้วเปิดใหม่เอง' : 'กำลังดาวน์โหลด…'}</p>
          <div class="load">
            <div class="track" role="progressbar" aria-label="ดาวน์โหลดแล้ว" aria-valuenow={percent}><span style:width="{percent}%"></span></div>
            <span class="percent" aria-hidden="true">{percent}%</span>
          </div>
        {:else if info.manual}
          <p>{info.manual}</p>
        {:else}
          {#if job.cancelled}<p role="status">ยกเลิกแล้ว โปรแกรมเดิมยังใช้ได้ตามปกติ</p>{/if}
          <p class="mute">เมื่อดาวน์โหลดเสร็จ โปรแกรมจะปิดแล้วเปิดใหม่เอง ดวงที่บันทึกไว้ในคลังยังอยู่ครบ</p>
        {/if}
        <Problem text={job.error || job.stopError} />
      </div>
    {/if}

    {#if !updater.locked}
      <div>
        <h3>รายละเอียด</h3>
        <dl class="about">
          <div><dt>ตำแหน่งดาว</dt><dd>คัมภีร์สุริยยาตร์</dd></div>
          <div><dt>ลัคนา</dt><dd>อายนางศะลาหิรี นับหนึ่งราศีเป็นหนึ่งเรือน</dd></div>
          <div><dt>ช่วงปี</dt><dd>พ.ศ. {buddhist(MIN_YEAR)} ถึง {buddhist(MAX_YEAR)}</dd></div>
          {#if app.library.value}<div><dt>คลังดวง</dt><dd>{app.library.value.path}</dd></div>{/if}
          <div><dt>อินเทอร์เน็ต</dt><dd>ใช้เมื่อค้นหาสถานที่ ตรวจหารุ่นใหม่ และอัปเดตเท่านั้น ไม่ส่งชื่อหรือดวงไปที่ใด</dd></div>
          <div><dt>ข้อมูลและฟอนต์</dt><dd>GeoNames (CC BY 4.0) © OpenStreetMap contributors, JPL Horizons, Inter และ Noto Sans Thai (OFL 1.1)</dd></div>
        </dl>
      </div>
    {/if}

    <div class="row end">
      {#if job.busy && !updater.installing}
        <button type="button" class="pill quiet" disabled={job.stopping} onclick={() => act(job.stop())}>{job.stopping ? 'กำลังหยุด…' : 'ยกเลิก'}</button>
      {:else if !updater.locked}
        <button type="button" class="pill quiet" onclick={() => updater.close()}>{info?.version ? 'ภายหลัง' : 'ปิด'}</button>
      {/if}
      {#if info?.manual}
        <button type="button" class="pill main" onclick={() => updater.openPage()}>เปิดหน้าดาวน์โหลด</button>
      {:else if info?.version}
        <button type="button" class="pill main" disabled={updater.locked || check.busy} onclick={() => act(job.error ? updater.retry() : updater.run())} data-update>
          {updater.locked ? 'กำลังอัปเดต…' : job.error ? 'ลองอีกครั้ง' : 'อัปเดต'}
        </button>
      {/if}
    </div>
  </div>
</Dialog>

<style>
  .form { display: flex; flex-direction: column; gap: 14px; }
  .who { display: flex; align-items: center; gap: 14px; }
  .who img { border-radius: 13px; }
  .who > div { flex: 1; }
  .who b { font-size: 17px; font-weight: 600; }
  .about dt { flex: none; width: 104px; }
  .about dd { flex: 1; overflow-wrap: anywhere; }
  dl > div { display: flex; justify-content: space-between; gap: 16px; padding: 6px 0; border-bottom: 1px solid var(--line); }
  dl > div:last-child { border-bottom: 0; }
  dt { color: var(--mute); }
  dd { font-variant-numeric: tabular-nums; }
  h3 { margin-bottom: 8px; }
  .notes { max-height: min(220px, 24vh); overflow-y: auto; padding: 10px 14px; border-radius: 12px; background: var(--bg); white-space: pre-wrap; overflow-wrap: anywhere; }
  .outcome { display: flex; flex-direction: column; gap: 12px; }
  .warn { padding: 10px 14px; border-radius: 12px; background: var(--bg); }
  .load { display: flex; align-items: center; gap: 14px; }
  .percent { min-width: 44px; text-align: right; font-variant-numeric: tabular-nums; }
  .track { flex: 1; height: 8px; border-radius: 99px; background: var(--line); overflow: hidden; }
  .track > span { display: block; height: 100%; border-radius: 99px; background: var(--ink); }
  .look:not(:has(p)) { margin-bottom: -14px; } /* empty, but always there for screen readers */
  .outcome { scroll-margin-bottom: 96px; } /* the height of the buttons that stay below */
  /* Always in reach, as in the export dialog. */
  .end { position: sticky; bottom: calc(-20px - env(safe-area-inset-bottom)); justify-content: flex-end; margin: 0 -8px -20px; padding: 10px 8px calc(20px + env(safe-area-inset-bottom)); background: var(--panel); }
</style>
