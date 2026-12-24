<script lang="ts">
  import { app } from '../lib/app.svelte'
  import { messageOf } from '../lib/api'
  import { personName } from '../lib/text'
  import { birthClock, birthLine, shortDate } from '../lib/time'
  import type { BirthData } from '../lib/types'
  import Dialog from './Dialog.svelte'
  import Icon from './Icon.svelte'
  import LibraryTrouble from './LibraryTrouble.svelte'
  import Problem from './Problem.svelte'

  // The saved charts, beside every screen. A click opens one on the screen that is there.
  let timer: ReturnType<typeof setTimeout> | undefined
  function type() {
    clearTimeout(timer)
    timer = setTimeout(() => app.loadPeople(), 150)
  }
  function look() {
    void app.checkLibrary() // a file that cannot be written still shows its people
    void app.loadPeople()
  }
  const people = $derived(app.people.value)
  const searching = $derived(!!app.find.trim())
  const on = (b: BirthData) => (app.screen === 'pair' ? app.pair.people.some((p) => p?.id === b.id) : app.birth?.id === b.id && (app.screen !== 'sky' || app.against))

  function choose(b: BirthData) {
    app.drawer = false
    if (app.screen === 'pair') app.pair.choose(app.pair.people[0] && !app.pair.people[1] ? 1 : 0, b)
    else if (app.screen === 'sky' && on(b)) app.against = false // the second click takes the person away again
    else void app.open(b)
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
</script>

<aside class={{ drawn: app.drawer }} aria-label="คลังดวง" id="library">
  <div class="top">
    <button type="button" class="pill main" onclick={() => app.startNew()} title="ดวงใหม่ (N)"><Icon name="plus" />ดวงใหม่</button>
    <label class="find"><span class="sr">ค้นหาชื่อหรือสถานที่ในคลัง</span><Icon name="find" />
      <input class="fld" type="search" autocomplete="off" placeholder="ค้นหาในคลัง" bind:value={app.find} oninput={type} data-field="search" />
    </label>
  </div>
  <div class="scroll body">
    <LibraryTrouble retry={look} />
    <Problem text={app.trouble ? '' : app.people.error} retry={look} />
    {#if people?.length}
      <ul class={{ busy: app.people.busy }}>
        {#each people as b (b.id)}
          <li class={{ on: on(b) }}>
            <button type="button" class="open" aria-current={on(b) ? 'true' : undefined} onclick={() => choose(b)}>
              <b class="cut">{personName(b)}</b>
              <span class="cut small mute tab">{shortDate(birthClock(b))} {b.place}</span>
            </button>
            <button type="button" class="tool" aria-label="แก้ไข {personName(b)}" title="แก้ไข" onclick={() => app.edit(b)}><Icon name="edit" /></button>
            <button type="button" class="tool" aria-label="ลบ {personName(b)}" title="ลบ" onclick={() => { deleteError = ''; doomed = b }}><Icon name="bin" /></button>
          </li>
        {/each}
      </ul>
    {:else if people}
      <p class="none">{searching ? 'ไม่พบดวงที่ตรงกับคำค้น' : 'ยังไม่มีดวงที่บันทึกไว้ กดดวงใหม่เพื่อเริ่ม'}</p>
    {/if}
  </div>
  <p class="foot small mute" role="status">{people ? (searching ? `พบ ${people.length} ดวง` : `บันทึกไว้ ${people.length} ดวง`) : app.people.error ? 'อ่านรายชื่อไม่ได้' : 'กำลังอ่านรายชื่อ…'}</p>
</aside>

{#if doomed}
  <Dialog title="ลบดวงนี้หรือไม่" locked={deleting} onclose={() => (doomed = null)}>
    <p><b>{personName(doomed)}</b></p>
    <p class="mute">{birthLine(doomed)}</p>
    <p class="gone">ลบแล้วเรียกคืนไม่ได้</p>
    <Problem text={deleteError} />
    <div class="row end">
      <button type="button" class="pill" disabled={deleting} onclick={() => (doomed = null)}>ยกเลิก</button>
      <button type="button" class="pill main" disabled={deleting} onclick={remove}>{deleting ? 'กำลังลบ…' : 'ลบดวง'}</button>
    </div>
  </Dialog>
{/if}

<style>
  aside { display: flex; flex-direction: column; min-height: 0; background: var(--panel); border-right: 1px solid var(--line); }
  .top { display: grid; gap: 8px; padding: 12px; }
  .find { position: relative; color: var(--mute); }
  .find :global(svg) { position: absolute; left: 10px; top: 9px; }
  .find .fld { padding-left: 32px; color: var(--ink); }
  .body { flex: 1; padding: 2px 8px 8px; }
  li { position: relative; display: flex; align-items: center; border-radius: 9px; transition: background 0.15s; content-visibility: auto; contain-intrinsic-size: auto 53px; }
  li:hover, li.on, li:focus-within { background: var(--soft); }
  .open { flex: 1; padding: 7px 9px; border-radius: 9px; }
  .open:focus-visible { outline-offset: -2px; }
  .open b, .open span { display: block; }
  .open b { font-weight: 500; }
  .on b { font-weight: 600; }
  .tool { width: 26px; height: 28px; opacity: 0; position: absolute; right: 4px; background: var(--soft); }
  .tool:nth-last-child(2) { right: 30px; }
  li:hover .tool, .tool:focus-visible { opacity: 1; }
  .tool:hover:not(:disabled) { background: var(--line); }
  .foot { padding: 9px 16px; border-top: 1px solid var(--line); }
  .gone { margin: 12px 0; }
  .end { justify-content: flex-end; margin-top: 16px; }
  @media (max-width: 1020px) {
    aside { position: fixed; z-index: 5; inset: 48px auto 0 0; width: 240px; translate: -100% 0; visibility: hidden; box-shadow: var(--shadow); transition: translate 0.3s var(--out), visibility 0s 0.3s; }
    aside.drawn { translate: 0 0; visibility: visible; transition-delay: 0s; }
  }
  @media (max-width: 1020px) and (prefers-reduced-motion: reduce) { aside, aside.drawn { transition: none; } }
</style>
