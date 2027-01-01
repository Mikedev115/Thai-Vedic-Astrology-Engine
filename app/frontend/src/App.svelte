<script lang="ts">
  import { api, connect, messageOf } from './lib/api'
  import { app } from './lib/app.svelte'
  import { personName } from './lib/text'
  import { BANGKOK, loadZone } from './lib/time'
  import { zoom } from './lib/zoom.svelte'
  import BirthSheet from './components/BirthSheet.svelte'
  import ExportDialog from './components/ExportDialog.svelte'
  import ImportDialog from './components/ImportDialog.svelte'
  import Library from './components/Library.svelte'
  import Problem from './components/Problem.svelte'
  import Rail, { menu } from './components/Rail.svelte'
  import Segmented from './components/Segmented.svelte'
  import TopBar from './components/TopBar.svelte'
  import UpdateDialog from './components/UpdateDialog.svelte'
  import PairPanel, { type PairTab } from './panels/PairPanel.svelte'
  import SearchPanel from './panels/SearchPanel.svelte'
  import SkyPanel, { type SkyTab } from './panels/SkyPanel.svelte'
  import TaksaPanel, { type TaksaTab } from './panels/TaksaPanel.svelte'
  import ChartStage from './stages/ChartStage.svelte'
  import DetailStage, { type DetailTab } from './stages/DetailStage.svelte'
  import PairStage from './stages/PairStage.svelte'

  const { updater, sky, search } = app
  let ready = $state(false)
  let broken = $state('')

  async function start() {
    broken = ''
    try {
      await connect()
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

  // What is read beside the chart. Every page remembers its own.
  type Tab = 'taksa' | 'sky' | 'pair'
  const tabs = {
    taksa: [{ value: 'places', text: 'ภูมิ' }, { value: 'periods', text: 'เสวยอายุ' }, { value: 'name', text: 'ตรวจชื่อ' }],
    sky: [{ value: 'stars', text: 'ดาว' }, { value: 'events', text: 'เหตุการณ์' }, { value: 'aspects', text: 'มุม' }, { value: 'search', text: 'ค้นหา' }],
    pair: [{ value: 'rules', text: 'เกณฑ์' }, { value: 'aspects', text: 'มุม' }],
  } satisfies { taksa: { value: TaksaTab; text: string }[]; sky: { value: SkyTab; text: string }[]; pair: { value: PairTab; text: string }[] }
  const tab = $state<{ taksa: TaksaTab; sky: SkyTab; pair: PairTab }>({ taksa: 'places', sky: 'stars', pair: 'rules' })
  let detail = $state<DetailTab>('planets')
  /** Whose panel it is; a birth chart has none. */
  const page = $derived<Tab | null>(app.inTaksa ? 'taksa' : app.screen === 'natal' ? null : app.screen)
  const wide = $derived(app.wide || !page)

  const pairNames = $derived.by<[string, string]>(() => {
    const [a, b] = app.pair.people.map((p) => (p ? personName(p) : ''))
    return a && a === b ? [`${a} (1)`, `${b} (2)`] : [a, b]
  })

  function key(e: KeyboardEvent) {
    zoom.key(e)
    const at = e.target as HTMLElement
    if (!ready || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || document.querySelector('dialog[open], :popover-open')) return
    // In the search field the first Esc empties it, as the browser does by itself.
    if (e.key === 'Escape' && app.drawer && !(app.find && at.matches?.('[type=search]'))) {
      app.drawer = false
      document.querySelector<HTMLElement>(`[data-opener="${app.side}"]`)?.focus()
      return e.preventDefault()
    }
    if (at.closest?.('input:not([type=radio], [type=checkbox]), select, [role=spinbutton]')) return
    const own = !!at.closest?.('input, [role=slider]') // arrows and the space bar mean something there
    const screen = menu[['Digit1', 'Digit2', 'Digit3'].indexOf(e.code)]
    // Codes and not letters, because a Thai layout has other characters there.
    if (screen) app.go(screen.screen)
    else if (e.code === 'KeyN') app.startNew()
    else if (e.code === 'KeyP') {
      if (!app.alone) app.wide = !app.wide
      else if (app.view) app.showDetail(!app.inDetail)
    } else if (e.key === 'Escape') {
      if (app.inDetail) app.showDetail(false)
      else app.selected = null
    }
    else if (app.screen !== 'sky') return // no time to move there
    else if (own) return
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') sky.step(e.key === 'ArrowLeft' ? -1 : 1)
    else if (e.key === ' ' && !at.closest?.('button, [role=button]')) sky.play()
    else return
    e.preventDefault()
  }

  /** A click beside the library closes it, and one beside the card of a body closes that. */
  function outside(e: PointerEvent) {
    const at = e.target as HTMLElement
    if (app.drawer && !at.closest('#library, [data-opener], dialog, [popover]')) app.drawer = false
    if (app.alone && !app.inSpace && app.selected && !at.closest('[data-card], [data-badge], [data-body], [data-division]')) app.selected = null
  }
</script>

<svelte:window onkeydown={key} onpointerdown={outside} />

{#if broken}
  <main class="broken"><h1>Astro</h1><Problem text={broken} retry={start} /></main>
{:else if !ready}
  <main class="broken"><p class="mute" role="status">กำลังเปิดโปรแกรม…</p></main>
{:else}
  <div class={['app', { wide }]}>
    <Rail />
    <Library />

    <!-- Every screen stays alive, so nothing is lost by looking elsewhere. -->
    <main>
      <TopBar names={pairNames} />
      <section class={['view', { on: app.screen !== 'pair' && !app.inDetail, night: app.inSpace }]} inert={app.screen === 'pair' || app.inDetail} data-screen={app.screen === 'natal' ? 'natal' : 'sky'}><ChartStage /></section>
      <section class={['view', { on: app.screen === 'pair' }]} inert={app.screen !== 'pair'} data-screen="pair"><PairStage names={pairNames} /></section>
      {#if app.inDetail && app.view}<section class="view on detail" aria-label="รายละเอียด" data-screen="detail"><DetailStage view={app.view} bind:tab={detail} /></section>{/if}
    </main>

    <section class="panel" hidden={wide} aria-label="รายละเอียด">
      <div class="tabs">
        {#if page === 'pair'}<Segmented wide label="รายละเอียด" bind:value={tab.pair} options={tabs.pair} />
        {:else if page === 'sky'}<Segmented wide label="รายละเอียด" bind:value={tab.sky} options={tabs.sky} />
        {:else if page === 'taksa'}<Segmented wide label="รายละเอียด" bind:value={tab.taksa} options={tabs.taksa} />{/if}
      </div>
      {#key `${page} ${page && tab[page]}`}
        <div class="scroll inner"><div class="come">
          {#if page === 'pair'}<PairPanel names={pairNames} tab={tab.pair} />
          {:else if page === 'sky'}{#if tab.sky === 'search'}<SearchPanel />{:else}<SkyPanel tab={tab.sky} />{/if}
          {:else if page === 'taksa'}{#if app.view?.chart.taksa}<TaksaPanel view={app.view} tab={tab.taksa} />{/if}{/if}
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
  .app { display: grid; grid-template-columns: 76px minmax(0, 1fr) 336px; height: 100%; padding: 0 env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left); }
  .app.wide { grid-template-columns: 76px minmax(0, 1fr); }

  main { container: stage / size; position: relative; overflow: clip; } /* not hidden: a hidden view waits 10px lower, and focus could scroll to it */
  .view {
    position: absolute; inset: 0; display: flex; flex-direction: column; padding-top: 60px; opacity: 0; visibility: hidden; translate: 0 10px;
    transition: opacity 0.22s, translate 0.32s var(--out), visibility 0s 0.22s;
  }
  .view.on { opacity: 1; visibility: visible; translate: 0 0; transition-delay: 0s; }
  .detail { background: var(--bg); } /* the chart fades out behind it */
  .panel { display: flex; flex-direction: column; min-height: 0; background: var(--panel); border-left: 1px solid var(--line); overflow: hidden; }
  .tabs { display: grid; align-content: center; flex: none; height: 60px; padding: 0 12px; }
  .inner { flex: 1; min-height: 0; padding: 0 8px 16px; }

  .notice {
    position: fixed; z-index: 20; left: 50%; top: 62px; transform: translate(-50%, -14px); max-width: calc(100vw - 32px);
    padding: 9px 16px; border-radius: 12px; background: var(--ink); color: var(--panel); font-weight: 500;
    opacity: 0; pointer-events: none; transition: opacity 0.2s, transform 0.3s var(--out);
  }
  .notice.shown { opacity: 1; transform: translate(-50%, 0); }

  @media (max-width: 1020px) {
    .app:not(.wide) { grid-template-columns: 68px minmax(0, 1fr) 310px; }
    .app.wide { grid-template-columns: 68px minmax(0, 1fr); }
  }
  /* A much enlarged window: the menu goes above, and its width to the chart. */
  @media (max-width: 900px) {
    .app { grid-template-rows: auto minmax(0, 1fr); }
    .app:not(.wide) { grid-template-columns: minmax(0, 1fr) 310px; }
    .app.wide { grid-template-columns: minmax(0, 1fr); }
  }
  /* Narrower still: one below the other, and the page scrolls. */
  @media (max-width: 760px) {
    .app { display: block; height: auto; }
    main { height: min(150vw, 720px); }
    .panel { border: 0; overflow: visible; }
    .inner { overflow: visible; }
  }
  @media (prefers-reduced-motion: reduce) { .view, .view.on { translate: none; transition-duration: 0.1s; } }
</style>
