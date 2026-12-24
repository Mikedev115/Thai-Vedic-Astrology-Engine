<script lang="ts">
  import { api, connect, messageOf } from './lib/api'
  import { app, type Screen } from './lib/app.svelte'
  import { theme } from './lib/theme.svelte'
  import ExportDialog from './components/ExportDialog.svelte'
  import Problem from './components/Problem.svelte'
  import UpdateDialog from './components/UpdateDialog.svelte'
  import Compare from './screens/Compare.svelte'
  import Library from './screens/Library.svelte'
  import Natal from './screens/Natal.svelte'
  import Taksa from './screens/Taksa.svelte'
  import Transit from './screens/Transit.svelte'

  const menu: { screen: Screen; text: string }[] = [
    { screen: 'natal', text: 'ดวงกำเนิด' }, { screen: 'compare', text: 'ดวงสมพงษ์' }, { screen: 'transit', text: 'ดาวจร' },
    { screen: 'taksa', text: 'ทักษา' }, { screen: 'library', text: 'คลังดวง' },
  ]

  const { updater } = app
  let ready = $state(false)
  let broken = $state('')

  async function start() {
    broken = ''
    try {
      app.mock = await connect()
      void updater.start() // also when the rest is broken: an update may repair it
      app.names = await api.Names()
      ready = true
    } catch (e) {
      broken = messageOf(e)
    }
  }
  void start()
</script>

<header>
  <div class="side">
    <b class="brand">Aetox Astro</b>
    {#if updater.version}
      <button type="button" class="nav version" title="ตรวจหารุ่นใหม่" onclick={() => updater.show()}>
        {#if updater.found}<span class="new" aria-hidden="true"></span>มีรุ่นใหม่ {updater.found}{:else}รุ่น {updater.version}{/if}
      </button>
    {/if}
  </div>
  <nav aria-label="เมนูหลัก">
    {#each menu as m (m.screen)}
      <button type="button" class="nav" aria-current={app.screen === m.screen ? 'page' : undefined} disabled={!ready}
        onclick={() => app.go(m.screen)}>{m.text}</button>
    {/each}
  </nav>
  <div class="side end">
    <button type="button" class="nav theme" onclick={() => theme.flip()}>{theme.current === 'dark' ? 'โหมดสว่าง' : 'โหมดมืด'}</button>
  </div>
</header>

{#if app.mock}
  <p class="mock small">โหมดตัวอย่างในเบราว์เซอร์ ดวงที่ไม่อยู่ในคลังตัวอย่างจะแสดงตัวเลขของดวงอื่น</p>
{/if}

<main>
  {#if broken}
    <Problem text={broken} retry={start} />
  {:else if !ready}
    <p class="mute" role="status">กำลังเปิดโปรแกรม…</p>
  {:else}
    <!-- Every screen stays alive, so nothing typed is lost by looking elsewhere. -->
    <div class="stack" hidden={app.screen !== 'natal'} data-screen="natal"><Natal /></div>
    <div class="stack" hidden={app.screen !== 'compare'} data-screen="compare"><Compare /></div>
    <div class="stack" hidden={app.screen !== 'transit'} data-screen="transit"><Transit /></div>
    <div class="stack" hidden={app.screen !== 'taksa'} data-screen="taksa"><Taksa /></div>
    <div class="stack" hidden={app.screen !== 'library'} data-screen="library"><Library /></div>
  {/if}
</main>

{#if app.exporter.what}<ExportDialog what={app.exporter.what} />{/if}
{#if updater.shown}<UpdateDialog />{/if}

<!-- Always in the page: a live region only speaks when its text changes. -->
<div class={['notice', { shown: !!app.notice }]} role="status">{app.notice}</div>

<style>
  header {
    display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0 24px;
    padding: 6px clamp(16px, 4vw, 56px); background: var(--panel);
  }
  .brand { font-size: 19px; }
  nav { display: flex; flex-wrap: wrap; }
  .nav { min-height: 44px; padding: 0 14px; color: var(--mute); border-radius: 12px; }
  .nav:hover:not(:disabled) { color: var(--ink); }
  .nav[aria-current] { color: var(--ink); font-weight: 600; }
  .theme { color: var(--ink); }
  /* Both sides get the same room, so the menu stays where it is when the text beside the name changes. */
  .side { flex: 1 1 0; min-width: max-content; display: flex; align-items: center; }
  .side.end { justify-content: flex-end; }
  .version { display: inline-flex; align-items: center; gap: 8px; font-size: 14px; }
  .version:has(.new) { color: var(--ink); font-weight: 600; }
  .new { width: 8px; height: 8px; border-radius: 50%; background: var(--ink); }
  .mock { padding: 6px 16px; text-align: center; color: var(--panel); background: var(--ink); }
  main { max-width: 1360px; margin: 0 auto; padding: 44px clamp(16px, 3vw, 40px) 64px; }
  .notice {
    position: fixed; z-index: 20; left: 50%; bottom: 28px; transform: translate(-50%, 20px); max-width: calc(100vw - 32px);
    padding: 12px 24px; border-radius: 99px; background: var(--ink); color: var(--panel); font-weight: 600;
    opacity: 0; pointer-events: none; transition: opacity 0.2s, transform 0.2s;
  }
  .notice.shown { opacity: 1; transform: translate(-50%, 0); }
</style>
