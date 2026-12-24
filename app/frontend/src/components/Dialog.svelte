<script lang="ts">
  import { tick, type Snippet } from 'svelte'

  // A native modal dialog: it traps the focus, closes with Esc and gives the focus
  // back. While locked nothing closes it: no key, and no close request of the browser.
  let { title, onclose, locked = false, children }: {
    title: string; onclose: () => void; locked?: boolean; children: Snippet
  } = $props()
  const id = $props.id()
  let dialog: HTMLDialogElement
  let heading: HTMLElement
  let leaving = false

  function show(node: HTMLDialogElement) {
    node.showModal()
    document.documentElement.style.overflow = 'hidden'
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
      document.documentElement.style.overflow = ''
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

<dialog aria-labelledby={id} bind:this={dialog} {@attach show} closedby={locked ? 'none' : 'closerequest'} onclose={closed}
  oncancel={(e) => { if (locked) e.preventDefault() }}>
  <h2 {id} tabindex="-1" bind:this={heading}>{title}</h2>
  {@render children()}
</dialog>

<style>
  dialog {
    width: min(680px, calc(100vw - 32px)); max-height: calc(100dvh - 32px); overflow-y: auto; border: 0;
    border-radius: 28px; padding: clamp(20px, 3vw, 36px); color: var(--ink); background: var(--panel);
  }
  dialog::backdrop { background: var(--veil); }
</style>
