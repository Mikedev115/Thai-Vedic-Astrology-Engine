<script lang="ts">
  // Above every chart, always in the same place: whose it is, how it is drawn, and what to do with it.
  import { tick } from 'svelte'
  import { app, type Look } from '../lib/app.svelte'
  import type { Exportable } from '../lib/exporter.svelte'
  import type { Side } from '../lib/pair.svelte'
  import { personName } from '../lib/text'
  import { birthClock, birthLine, shortDate, time } from '../lib/time'
  import type { BirthData } from '../lib/types'
  import Icon, { type Name } from './Icon.svelte'
  import Pick from './Pick.svelte'

  let { names }: { names: [string, string] } = $props()
  const { sky, pair } = app

  const inPair = $derived(app.screen === 'pair')
  const person = $derived(app.screen === 'sky' ? app.companion : app.lost ?? app.birth)
  const looks: { value: Look; text: string; icon: Name }[] = [{ value: 'small', text: 'ย่อ', icon: 'wheel' }, { value: 'full', text: 'เต็ม', icon: 'rings' }, { value: 'space', text: '3 มิติ', icon: 'cube' }]
  /** Its code and its stars are read when they are first wanted; pointing at the menu is enough. */
  const fetchSpace = () => void import('./Space.svelte').catch(() => {}) // the stage tells of a failure

  /** What the button would export; without anybody there is no report. */
  const report = $derived.by<Exportable | null>(() => {
    const none = { b: null, at: null, scan: null }
    if (inPair) return pair.people[0] && { ...none, report: 'compare', a: pair.people[0], b: pair.people[1] }
    if (app.screen === 'natal') return app.birth && { ...none, report: 'natal', a: app.birth }
    return app.companion && { ...none, report: 'transit', a: app.companion, at: sky.reading.value?.moment ?? null }
  })
  const ready = $derived(!!report && (inPair ? !!pair.result.value && !pair.result.busy : app.screen === 'natal' || sky.settled))

  const send = $derived(report || inPair ? { text: 'ส่งออก', icon: 'out' as const, disabled: !ready, run: () => app.exporter.open(report!) } : null)

  async function browse(side: Side) {
    if (app.drawer && app.side === side) return void (app.drawer = false)
    app.browse(side)
    await tick()
    document.querySelector<HTMLElement>('#library [type=search]')?.focus()
  }
</script>

{#snippet who(side: Side, name: string, b: BirthData | null, none: string)}
  <button type="button" class="who" id={side ? undefined : 'open-library'} data-opener={side} title={b ? `${birthLine(b)} ${b.place}` : 'คลังดวง'}
    aria-expanded={app.drawer && app.side === side} aria-controls="library" onclick={() => browse(side)}>
    <span><b class="cut">{name}</b>
      <small class="cut">{#if b}<span class="long">{birthLine(b)}</span> <span class="short">{shortDate(birthClock(b))} {time(birthClock(b))}</span><span class="place">{b.place}</span>{:else}{none}{/if}</small></span>
    <Icon name="down" />
  </button>
{/snippet}

<div class={['topbar', { night: app.inSpace, pair: inPair }]}>
  {#if inPair}
    <h1 class="sr">ดวงสมพงษ์</h1>
    {@render who(0, names[0] || 'เลือกคนที่ 1', pair.people[0], 'จากคลังดวง หรือกรอกเอง')}
    <button type="button" class="tool" aria-label="สลับฝ่าย" title="สลับฝ่าย" disabled={!pair.people[0] && !pair.people[1]} onclick={() => pair.swap()}><Icon name="swap" /></button>
    {@render who(1, names[1] || 'เลือกคนที่ 2', pair.people[1], 'จากคลังดวง หรือกรอกเอง')}
  {:else}
    <h1>{@render who(0, person ? personName(person) : app.screen === 'sky' ? 'ดาวจรอย่างเดียว' : 'เลือกดวง', person, app.screen === 'sky' ? 'เลือกดวงเพื่อเทียบ' : 'จากคลังดวง')}</h1>
    {#if person && person === app.birth}<button type="button" class="tool" aria-label="แก้ไข" title="แก้ไขข้อมูลเกิด" onclick={() => app.edit(person)}><Icon name="edit" /></button>{/if}
  {/if}
  <button type="button" class="tool plus" aria-label="ดวงใหม่" title="ดวงใหม่ (N)" onclick={() => app.startNew()}><Icon name="plus" /></button>

  <div class="right">
    {#if app.screen === 'sky' || (app.alone && app.view && !app.inDetail)}
      <div role="presentation" onpointerenter={fetchSpace}><Pick caption="ตัวเลือก" label="แบบของผัง" options={looks} bind:value={app.look} action={send} align="end" /></div>
    {:else if send}
      <button type="button" class="pill" aria-label={send.text} title={send.text} disabled={send.disabled} onclick={send.run}><Icon name={send.icon} /><span class="word">{send.text}</span></button>
    {/if}
    {#if app.alone}
      {#if app.view}
        <button type="button" class="pill" aria-label={app.inDetail ? 'กลับไปที่ผัง' : 'รายละเอียด'} title="{app.inDetail ? 'กลับไปที่ผัง' : 'รายละเอียดทั้งหมด'} (P)" onclick={() => app.showDetail(!app.inDetail)} data-detail>
          <Icon name={app.inDetail ? 'wheel' : 'menu'} /><span class="word">{app.inDetail ? 'กลับไปที่ผัง' : 'รายละเอียด'}</span>
        </button>
      {/if}
    {:else}<button type="button" class="tool" aria-label="รายละเอียด" title="{app.wide ? 'แสดง' : 'ซ่อน'}รายละเอียด (P)" aria-expanded={!app.wide} onclick={() => (app.wide = !app.wide)} data-panel><Icon name="panel" /></button>{/if}
  </div>
</div>

<style>
  .topbar { position: absolute; z-index: 4; inset: 0 0 auto; display: flex; align-items: center; gap: 2px; height: 60px; padding: 0 max(14px, env(safe-area-inset-right)) 0 max(8px, env(safe-area-inset-left)); }
  .topbar.night { background: none; }
  h1 { display: flex; flex: 0 1 auto; font-size: inherit; }
  .who { display: flex; align-items: center; gap: 8px; flex: 0 1 auto; max-width: min(100%, 380px); padding: 5px 10px; border-radius: 11px; text-align: start; transition: background 0.15s; }
  .who:hover, .who[aria-expanded='true'] { background: var(--soft); }
  .who b, small { display: block; }
  .who b { font-size: 15px; line-height: 1.4; font-weight: 600; }
  small { font-size: 12px; line-height: 1.35; font-weight: 400; color: var(--mute); font-variant-numeric: tabular-nums; }
  .who :global(svg) { color: var(--mute); }
  .short { display: none; }
  .right { display: flex; align-items: center; gap: 6px; flex: none; margin-left: auto; padding-left: 10px; }
  .right > div { display: flex; }
  .tool[aria-expanded='true']:not(:hover) { background: none; }
  .night .who:hover, .night .who[aria-expanded='true'] { background: rgb(40 40 46 / 0.82); }

  /* The date and the time always read whole; the place gives way first. */
  @container stage (max-width: 860px) {
    .long { display: none; }
    small { display: flex; gap: 4px; }
    .short { display: block; flex: 0 0 auto; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .place { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  }
  @container stage (max-width: 520px) { .plus { display: none; } } /* the library has one too */
  @container stage (max-width: 700px) { .word { display: none; } .pill { width: 32px; padding: 0; } }
  @media (max-width: 760px) {
    .tool { width: 44px; height: 44px; }
    .pill { width: 44px; min-height: 44px; padding: 0; }
    .who { min-height: 44px; }
  }
  /* A phone gives every spare pixel to the name and the birth line. */
  @media (max-width: 600px) {
    .topbar { padding: 0 max(8px, env(safe-area-inset-right)) 0 max(6px, env(safe-area-inset-left)); }
    /* Two people share the row, and their birth lines stand under the wheels. */
    .pair .who small { display: none; }
    .who { gap: 4px; padding: 5px 4px; }
    .who :global(svg.icon) { width: 14px; height: 14px; }
    .right { gap: 4px; padding-left: 2px; }
    .right :global(.pill) { gap: 4px; padding: 0 12px; }
  }
</style>
