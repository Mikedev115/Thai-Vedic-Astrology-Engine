<script lang="ts" generics="T extends string">
  // A choice of one that stays folded: a button with what is chosen, and the rest in a menu.
  // With a caption the button says that instead, for a menu that also holds something to do.
  import Icon, { type Name } from './Icon.svelte'
  import Popover from './Popover.svelte'

  let { label, options, value = $bindable(), caption, action, align = 'middle' }: {
    label: string; options: { value: T; text: string; note?: string; icon?: Name }[]; value: T
    caption?: string; action?: { text: string; icon: Name; disabled: boolean; run: () => void } | null; align?: 'start' | 'end' | 'middle'
  } = $props()
  const shown = $derived(options.find((o) => o.value === value)?.text ?? '')

  /** The keyboard starts at the chosen one. */
  function begin(menu: HTMLElement) {
    const frame = requestAnimationFrame(() => menu.querySelector<HTMLElement>('[aria-checked=true]')?.focus())
    return () => cancelAnimationFrame(frame)
  }
  function key(e: KeyboardEvent) {
    if (e.key === 'Escape' || e.key === 'Tab') return
    e.stopPropagation() // the arrows and Space also move the time
    const items = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('button:not(:disabled)')]
    const at = items.indexOf(document.activeElement as HTMLElement)
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: items.length - 1 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    items[(to + items.length) % items.length].focus()
  }
</script>

<Popover name={caption ?? `${label}: ${shown}`} title={caption ?? label} {align}>
  {#snippet button()}{#if caption}<span class="cap">{caption}</span><span class="pick">{shown}</span>{:else}<span class="label">{label}</span><span>{shown}</span>{/if}<Icon name="down" />{/snippet}
  {#snippet children(close)}
    <div class="menu" role="menu" tabindex="-1" aria-label={caption ?? label} onkeydown={key} {@attach begin}>
      {#if caption}<p class="mute small" aria-hidden="true">{label}</p>{/if}
      {#each options as o (o.value)}
        <button type="button" role="menuitemradio" aria-checked={value === o.value} aria-label={o.text} onclick={() => { close(); value = o.value }}>
          {#if o.icon}<Icon name={o.icon} />{/if}<span class="words"><span>{o.text}</span>{#if o.note}<span class="mute small">{o.note}</span>{/if}</span>
        </button>
      {/each}
      {#if action}
        <hr />
        <button type="button" role="menuitem" class="action" disabled={action.disabled} onclick={() => { close(); action.run() }}><Icon name={action.icon} />{action.text}</button>
      {/if}
    </div>
  {/snippet}
</Popover>

<style>
  .label { color: var(--mute); font-weight: 400; }
  .menu { display: grid; gap: 2px; min-width: 150px; }
  .menu button { display: flex; align-items: center; gap: 8px; padding: 6px 12px; border-radius: 9px; white-space: nowrap; transition: background 0.15s; }
  .words { display: grid; }
  .menu .action:disabled { color: var(--mute); }
  .menu p { padding: 4px 12px 2px; }
  hr { height: 1px; margin: 4px 10px; border: 0; background: var(--line); }
  .menu button:hover:not(:disabled), .menu button:focus-visible { background: var(--soft); }
  .menu button:focus-visible { outline-offset: -2px; }
  .menu [aria-checked='true'] { background: var(--raise); font-weight: 600; }
  .menu .small { font-weight: 400; }
  .pick { display: none; }
  /* A narrow stage shows what is chosen instead of the word that names the choice. */
  @container stage (max-width: 700px) {
    .label, .cap { display: none; }
    .pick { display: inline; }
  }
  @media (max-width: 760px) {
    .menu button { min-height: 44px; }
  }
</style>
