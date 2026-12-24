<script lang="ts">
  import { api, connect, messageOf } from './lib/api'
  import { app, type Screen } from './lib/app.svelte'
  import { personName } from './lib/text'
  import { theme } from './lib/theme.svelte'
  import { BANGKOK, loadZone } from './lib/time'
  import { zoom } from './lib/zoom.svelte'
  import BirthSheet from './components/BirthSheet.svelte'
  import ExportDialog from './components/ExportDialog.svelte'
  import Icon from './components/Icon.svelte'
  import ImportDialog from './components/ImportDialog.svelte'
  import Menu from './components/Menu.svelte'
  import Problem from './components/Problem.svelte'
  import Segmented from './components/Segmented.svelte'
  import Sidebar from './components/Sidebar.svelte'
  import UpdateDialog from './components/UpdateDialog.svelte'
  import NatalPanel, { type NatalTab } from './panels/NatalPanel.svelte'
  import PairPanel from './panels/PairPanel.svelte'
  import SearchPanel from './panels/SearchPanel.svelte'
  import SkyPanel from './panels/SkyPanel.svelte'
  import TaksaPanel, { type TaksaTab } from './panels/TaksaPanel.svelte'
  import ChartStage from './stages/ChartStage.svelte'
  import PairStage from './stages/PairStage.svelte'
  import TaksaStage from './stages/TaksaStage.svelte'

  const menu: { screen: Screen; text: string }[] = [
    { screen: 'sky', text: 'ดาวจร' }, { screen: 'natal', text: 'ดวงกำเนิด' }, { screen: 'pair', text: 'ดวงสมพงษ์' }, { screen: 'taksa', text: 'ทักษา' },
  ]

  const { updater, sky, search } = app
  let ready = $state(false)
  let broken = $state('')

  async function start() {
    broken = ''
    try {
      app.mock = await connect()
      void updater.start() // also when the rest is broken: an update may repair it
      ;[app.names] = await Promise.all([api.Names(), loadZone(BANGKOK, (zone) => api.ZoneOffsets(zone))])
      ready = true
      sky.start()
      void app.checkLibrary()
      void app.loadPeople()
    } catch (e) {
      broken = messageOf(e)
    }
  }
  void start()

  // What follows the person on screen.
  $effect(() => { if (ready) sky.follow(app.companion) })
  $effect(() => { if (ready) search.meet(app.companion ? app.key : '', sky.zone) })
  $effect(() => { app.taksa.meet(app.key, app.birth) })

  // Not in the markup: listeners there cannot say that they may stop the scrolling.
  $effect(() => {
    addEventListener('wheel', zoom.wheel, { passive: false })
    return () => removeEventListener('wheel', zoom.wheel)
  })

  let skyTab = $state<'now' | 'search'>('now')
  let natalTab = $state<NatalTab>('planets')
  let taksaTab = $state<TaksaTab>('places')
  let moon = $state(false)

  const pairNames = $derived.by<[string, string]>(() => {
    const [a, b] = app.pair.people.map((p) => (p ? personName(p) : ''))
    return a && a === b ? [`${a} (1)`, `${b} (2)`] : [a, b]
  })

  /** The light under the menu. */
  let light = $state({ x: 0, width: 0 })
  function follow(nav: HTMLElement) {
    void app.screen
    const place = () => {
      const on = nav.querySelector<HTMLElement>('[aria-current]')
      if (on?.offsetWidth) light = { x: on.offsetLeft, width: on.offsetWidth }
    }
    const size = new ResizeObserver(place)
    size.observe(nav)
    return () => size.disconnect()
  }

  function key(e: KeyboardEvent) {
    zoom.key(e)
    const at = e.target as HTMLElement
    if (!ready || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || document.querySelector('dialog[open], :popover-open')) return
    if (at.closest?.('input:not([type=radio], [type=checkbox]), select, [role=spinbutton]')) return
    const own = !!at.closest?.('input, [role=slider]') // arrows and the space bar mean something there
    const screen = menu[['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code)]
    // Codes and not letters, because a Thai layout has other characters there.
    if (screen) app.go(screen.screen)
    else if (e.code === 'KeyN') app.startNew()
    else if (e.key === 'Escape') { app.selected = null; app.drawer = false } else if (app.screen !== 'sky') return
    else if (own) return
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') sky.step(e.key === 'ArrowLeft' ? -1 : 1)
    else if (e.key === ' ' && !at.closest?.('button, [role=button]')) sky.play()
    else return
    e.preventDefault()
  }

  /** A click beside the library closes it, where it lies over the page. */
  function outside(e: PointerEvent) {
    if (app.drawer && !(e.target as HTMLElement).closest('#library, #open-library, dialog, [popover]')) app.drawer = false
  }

  function flip() {
    if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(() => theme.flip())
    else theme.flip()
  }
</script>

<svelte:window onkeydown={key} onpointerdown={outside} />

{#if broken}
  <main class="broken"><h1>Aetox Astro</h1><Problem text={broken} retry={start} /></main>
{:else if !ready}
  <main class="broken"><p class="mute" role="status">กำลังเปิดโปรแกรม…</p></main>
{:else}
  <div class="app">
    <header>
      <div class="brand">
        <button type="button" class="tool" id="open-library" aria-label="คลังดวง" aria-expanded={app.drawer} aria-controls="library" onclick={() => (app.drawer = !app.drawer)}><Icon name="menu" /></button>
        <b>Aetox Astro</b>
        {#if updater.version}
          <button type="button" class={['version small', { new: updater.found }]} title="เกี่ยวกับโปรแกรมและอัปเดต" onclick={() => updater.show()}>{updater.found ? `มีรุ่นใหม่ ${updater.found}` : `รุ่น ${updater.version}`}</button>
        {/if}
      </div>
      <nav aria-label="เมนูหลัก" {@attach follow}>
        <i style:width="{light.width}px" style:transform="translateX({light.x}px)"></i>
        {#each menu as m, i (m.screen)}
          <button type="button" aria-current={app.screen === m.screen ? 'page' : undefined} title="กด {i + 1}" onclick={() => app.go(m.screen)}>{m.text}</button>
        {/each}
      </nav>
      <div class="tools">
        {#if app.mock}<span class="mock small mute" title="ดวงที่ไม่อยู่ในคลังตัวอย่างจะแสดงตัวเลขของดวงอื่น">โหมดตัวอย่าง</span>{/if}
        <button type="button" class="tool" aria-label={theme.current === 'dark' ? 'โหมดสว่าง' : 'โหมดมืด'} title={theme.current === 'dark' ? 'โหมดสว่าง' : 'โหมดมืด'} onclick={flip}><Icon name="half" /></button>
        <Menu />
      </div>
    </header>

    <Sidebar />

    <!-- Every screen stays alive, so nothing is lost by looking elsewhere. -->
    <main>
      <section class={['view', { on: app.screen === 'sky' || app.screen === 'natal' }]} inert={app.screen !== 'sky' && app.screen !== 'natal'} data-screen={app.screen === 'natal' ? 'natal' : 'sky'}><ChartStage {moon} /></section>
      <section class={['view', { on: app.screen === 'pair' }]} inert={app.screen !== 'pair'} data-screen="pair"><PairStage names={pairNames} /></section>
      <section class={['view', { on: app.screen === 'taksa' }]} inert={app.screen !== 'taksa'} data-screen="taksa"><TaksaStage /></section>
    </main>

    <section class="panel" aria-label="รายละเอียด">
      {#if app.screen === 'sky'}
        <div class="tabs"><Segmented wide label="รายละเอียด" bind:value={skyTab} options={[{ value: 'now', text: 'ดาวและเหตุการณ์' }, { value: 'search', text: 'ค้นหาเหตุการณ์' }]} /></div>
      {:else if app.screen === 'natal' && app.view}
        <div class="tabs"><Segmented wide label="รายละเอียด" bind:value={natalTab} options={[{ value: 'planets', text: 'ดาว' }, { value: 'tables', text: 'ตาราง' }, { value: 'aspects', text: 'มุม' }, { value: 'yogas', text: 'โยค' }, { value: 'dasha', text: 'ทศา' }]} /></div>
      {:else if app.screen === 'taksa' && app.view}
        <div class="tabs"><Segmented wide label="รายละเอียด" bind:value={taksaTab} options={[{ value: 'places', text: 'ภูมิ' }, { value: 'periods', text: 'เสวยอายุ' }, { value: 'name', text: 'ตรวจชื่อ' }]} /></div>
      {/if}
      {#key [app.screen, skyTab, natalTab, taksaTab].join()}
        <div class="scroll inner"><div class="come">
          {#if app.screen === 'sky'}
            {#if skyTab === 'now'}<SkyPanel bind:moon />{:else}<SearchPanel />{/if}
          {:else if app.screen === 'pair'}<PairPanel names={pairNames} />
          {:else if app.view}
            {#if app.screen === 'natal'}<NatalPanel view={app.view} tab={natalTab} />{:else if app.view.chart.taksa}<TaksaPanel view={app.view} tab={taksaTab} />{/if}
          {/if}
        </div></div>
      {/key}
    </section>
  </div>

  {#if app.sheet}<BirthSheet bind:sheet={app.sheet} />{/if}
  {#if app.importing}<ImportDialog />{/if}
{/if}

{#if app.exporter.what}<ExportDialog what={app.exporter.what} />{/if}
{#if updater.shown}<UpdateDialog />{/if}

<!-- Always in the page: a live region only speaks when its text changes. -->
<div class={['notice', { shown: !!app.notice }]} role="status">{app.notice}</div>

<style>
  .broken { display: grid; place-content: center; gap: 12px; height: 100%; padding: 16px; }
  .app { display: grid; grid-template: 48px minmax(0, 1fr) / 216px minmax(0, 1fr) 336px; height: 100%; }
  header { grid-column: 1 / -1; display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: 12px; padding: 0 12px 0 16px; background: var(--panel); border-bottom: 1px solid var(--line); }
  .brand, .tools { display: flex; align-items: center; gap: 8px; }
  .brand b { font-size: 15px; font-weight: 600; white-space: nowrap; }
  .tools { justify-content: flex-end; gap: 2px; }
  #open-library { display: none; }
  .version { padding: 3px 9px; border-radius: 99px; color: var(--mute); white-space: nowrap; transition: background 0.15s, color 0.15s; }
  .version:hover { background: var(--soft); color: var(--ink); }
  .version.new, .version.new:hover { font-weight: 600; background: var(--ink); color: var(--panel); }
  .mock { margin-right: 8px; white-space: nowrap; }
  nav { position: relative; display: flex; padding: 2px; border-radius: 9px; background: var(--soft); }
  nav i { position: absolute; top: 2px; left: 0; height: 28px; border-radius: 7px; background: var(--raise); box-shadow: 0 1px 3px rgb(0 0 0 / 0.14); transition: transform 0.32s var(--out), width 0.32s var(--out); }
  nav button { position: relative; height: 28px; padding: 0 12px; border-radius: 7px; color: var(--mute); white-space: nowrap; transition: color 0.2s; }
  nav button:hover, nav [aria-current] { color: var(--ink); }
  nav [aria-current] { font-weight: 600; }

  main { position: relative; overflow: hidden; }
  .view {
    position: absolute; inset: 0; display: flex; flex-direction: column; opacity: 0; visibility: hidden; translate: 0 10px;
    transition: opacity 0.22s, translate 0.32s var(--out), visibility 0s 0.22s;
  }
  .view.on { opacity: 1; visibility: visible; translate: 0 0; transition-delay: 0s; }
  .panel { display: flex; flex-direction: column; min-height: 0; background: var(--panel); border-left: 1px solid var(--line); overflow: hidden; }
  .tabs { padding: 10px 12px 4px; }
  .inner { flex: 1; min-height: 0; padding: 4px 8px 16px; }

  .notice {
    position: fixed; z-index: 20; left: 50%; top: 58px; transform: translate(-50%, -14px); max-width: calc(100vw - 32px);
    padding: 9px 16px; border-radius: 12px; background: var(--ink); color: var(--panel); font-weight: 500;
    opacity: 0; pointer-events: none; transition: opacity 0.2s, transform 0.3s var(--out);
  }
  .notice.shown { opacity: 1; transform: translate(-50%, 0); }

  @media (max-width: 1020px) {
    .app { grid-template-columns: minmax(0, 1fr) 310px; }
    #open-library { display: inline-grid; }
  }
  /* A narrow or much enlarged window: one below the other, and the page scrolls. */
  @media (max-width: 760px) {
    .app { display: block; height: auto; }
    header { position: sticky; top: 0; z-index: 6; grid-template-columns: auto auto; padding: 8px 12px; }
    nav { grid-area: 2 / 1 / 3 / -1; }
    nav button { flex: 1; padding: 0 4px; text-align: center; }
    main { height: min(150vw, 720px); }
    .panel { border: 0; overflow: visible; }
    .inner { overflow: visible; }
  }
  @media (prefers-reduced-motion: reduce) { .view, .view.on { translate: none; transition-duration: 0.1s; } nav i { transition: none; } }
</style>
