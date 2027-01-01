<script lang="ts">
  import { tick, type Snippet } from 'svelte'

  // A native modal dialog: it traps the focus, closes with Esc and gives the focus
  // back. While locked nothing closes it: no key, and no close request of the browser.
  // wide fills the window: a card on the left, and whatever the children lay beside it.
  let { title, onclose, locked = false, wide = false, children }: {
    title: string; onclose: () => void; locked?: boolean; wide?: boolean; children: Snippet
  } = $props()
  const id = $props.id()
  let dialog: HTMLDialogElement
  let heading: HTMLElement
  let leaving = false

  function show(node: HTMLDialogElement) {
    node.showModal()
    // On the window and before everybody else, because the focus can be outside.
    // Without closedby the browser lets a repeated Esc through any cancel handler.
    const hold = (e: KeyboardEvent) => {
      if (!locked || e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
    }
    window.addEventListener('keydown', hold, true)
    return () => {
      window.removeEventListener('keydown', hold, true)
      leaving = true
      node.close() // gives the focus back
    }
  }

  function closed() {
    if (leaving) return
    if (locked) dialog.showModal()
    else onclose()
  }

  // A button that is switched off lets go of the focus.
  $effect(() => {
    void locked
    void tick().then(() => {
      const at = document.activeElement
      if (!leaving && (!dialog.contains(at) || at!.matches(':disabled'))) heading.focus({ preventScroll: true })
    })
  })
</script>

<dialog class={['scroll', { wide }]} aria-labelledby={id} bind:this={dialog} {@attach show} closedby={locked ? 'none' : 'closerequest'} onclose={closed}
  oncancel={(e) => { if (locked) e.preventDefault() }}>
  <h2 {id} tabindex="-1" bind:this={heading}>{title}</h2>
  {@render children()}
</dialog>

<style>
  dialog {
    width: min(560px, calc(100vw - 24px - env(safe-area-inset-left) - env(safe-area-inset-right))); max-width: none; max-height: calc(100dvh - 24px - env(safe-area-inset-top) - env(safe-area-inset-bottom)); padding: 20px; border: 0; border-radius: 20px;
    color: var(--ink); background: var(--panel); box-shadow: var(--shadow); opacity: 1;
    transition: opacity 0.24s var(--out), translate 0.24s var(--out);
  }
  dialog::backdrop { background: var(--veil); transition: opacity 0.24s; }
  @starting-style {
    dialog { opacity: 0; translate: 0 16px; }
    dialog::backdrop { opacity: 0; }
  }
  h2 { margin-bottom: 14px; }
  .wide {
    --left: 388px; --right: 416px; /* what the cards cover, with their margins */
    display: grid; grid-template: auto minmax(0, 1fr) / var(--left) minmax(0, 1fr); width: 100vw; max-width: 100vw; height: 100dvh; max-height: 100dvh;
    padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left); border-radius: 0; overflow: hidden; background: var(--bg); box-shadow: none;
  }
  .wide h2 { z-index: 1; margin: 16px 0 0 16px; padding: 18px 20px 12px; border-radius: 20px 20px 0 0; background: var(--panel); }
  @media (max-width: 1150px) { .wide { --left: 340px; --right: 340px; } }
  @media (max-width: 760px) {
    dialog { scroll-padding-bottom: 24px; }
    .wide { display: block; overflow-y: auto; background: var(--panel); }
    .wide h2 { margin: 0; }
  }
  @media (prefers-reduced-motion: reduce) { dialog { transition-duration: 0.1s; } @starting-style { dialog { translate: none; } } }
</style>
