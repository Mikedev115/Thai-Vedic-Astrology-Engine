<script module lang="ts">
  import type { Screen } from '../lib/app.svelte'

  /** The pages, in the order of the keys 1, 2, 3. */
  export const menu: { screen: Screen; text: string }[] = [
    { screen: 'natal', text: 'ดวงกำเนิด' }, { screen: 'sky', text: 'ดาวจร' }, { screen: 'pair', text: 'สมพงษ์' },
  ]
</script>

<script lang="ts">
  // The left edge: where to go. At its foot, what belongs to the program and not to a chart.
  import { app } from '../lib/app.svelte'
  import { theme } from '../lib/theme.svelte'
  import Icon from './Icon.svelte'
  import Menu from './Menu.svelte'

  const { updater } = app
  const other = $derived(theme.current === 'dark' ? 'โหมดสว่าง' : 'โหมดมืด')

  function flip() {
    if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(() => theme.flip())
    else theme.flip()
  }
</script>

<header>
  <nav aria-label="เมนูหลัก">
    {#each menu as m, i (m.screen)}
      <button type="button" aria-current={app.screen === m.screen ? 'page' : undefined} title="กด {i + 1}" onclick={() => app.go(m.screen)}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          {#if m.screen === 'natal'}<circle cx="12" cy="12" r="9.5" /><path d="M9.6 2.9v18.2M14.4 2.9v18.2M2.9 9.6h18.2M2.9 14.4h18.2" />
          {:else if m.screen === 'sky'}<circle cx="12" cy="12" r="4.2" /><ellipse cx="12" cy="12" rx="10.5" ry="3.8" transform="rotate(-28 12 12)" />
          {:else}<circle cx="8.5" cy="12" r="6.3" /><circle cx="15.5" cy="12" r="6.3" />{/if}
        </svg>{m.text}
      </button>
    {/each}
  </nav>
  <div class="foot">
    <button type="button" class="low" aria-label={other} title={other} onclick={flip}><Icon name="half" /><span>{theme.current === 'dark' ? 'สว่าง' : 'มืด'}</span></button>
    <Menu />
    {#if updater.version}
      <button type="button" class={['version', { new: updater.found }]} title="เกี่ยวกับโปรแกรมและอัปเดต" onclick={() => updater.show()}>{updater.found ? `มีรุ่นใหม่ ${updater.found}` : `รุ่น ${updater.version}`}</button>
    {/if}
  </div>
</header>

<style>
  header { display: flex; flex-direction: column; justify-content: space-between; gap: 12px; padding: calc(10px + env(safe-area-inset-top)) 6px 10px; background: var(--panel); border-right: 1px solid var(--line); overflow: hidden auto; scrollbar-width: none; }
  nav, .foot { display: grid; gap: 4px; }
  nav button, .foot :global(.low) {
    display: grid; justify-items: center; gap: 4px; padding: 9px 0 7px; border-radius: 12px; font-size: 12px; line-height: 1.3; text-align: center; color: var(--mute);
    transition: background 0.15s, color 0.15s;
  }
  nav button:hover, nav [aria-current], .foot :global(.low:hover), .foot :global(.low[aria-expanded='true']) { background: var(--soft); color: var(--ink); }
  nav [aria-current] { font-weight: 600; }
  nav svg { width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
  .foot :global(.low) { padding: 7px 0 6px; }
  .version { font-size: 12px; line-height: 1.35; text-align: center; padding: 4px 2px; border-radius: 9px; color: var(--mute); transition: background 0.15s, color 0.15s; }
  .version:hover { background: var(--soft); color: var(--ink); }
  .version.new, .version.new:hover { font-weight: 600; background: var(--ink); color: var(--panel); }

  /* Above the page instead of beside it. */
  @media (max-width: 900px) {
    header { grid-column: 1 / -1; position: sticky; z-index: 6; top: 0; flex-direction: row; align-items: center; padding: calc(6px + env(safe-area-inset-top)) 10px 6px; border: 0; border-bottom: 1px solid var(--line); }
    nav, .foot { grid-auto-flow: column; align-items: center; }
    nav button, .foot :global(.low) { grid-auto-flow: column; align-items: center; gap: 7px; min-height: 32px; padding: 4px 10px; }
    nav svg { width: 20px; height: 20px; }
  }
  @media (max-width: 760px) {
    nav button, .foot :global(.low) { min-height: 44px; }
    .version { min-height: 44px; display: grid; place-items: center; }
  }
  /* A phone is too narrow for six names: the three pages keep theirs, over the icon; the rest are icons alone, and the version waits in the menu. */
  @media (max-width: 600px) {
    header { gap: 6px; padding-inline: 6px; }
    nav button { grid-auto-flow: row; align-content: center; gap: 1px; min-width: 44px; padding: 2px 6px; white-space: nowrap; }
    nav svg { width: 18px; height: 18px; }
    .foot :global(.low) { justify-content: center; width: 44px; padding: 0; }
    .foot :global(.low > span) { display: none; }
    .version { display: none; }
  }
</style>
