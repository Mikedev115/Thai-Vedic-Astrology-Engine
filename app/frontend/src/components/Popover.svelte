<script lang="ts">
  import { tick, type Snippet } from 'svelte'

  // Something that opens under its button. A click elsewhere or Esc closes it. The
  // browser keeps it on top of everything and gives the focus back.
  let { button, children, name, title, kind = 'pill', align = 'start', disabled = false, open = $bindable(false), onopen }: {
    button: Snippet; children: Snippet<[close: () => void]>; name?: string; title?: string
    kind?: string; align?: 'start' | 'end' | 'middle'; disabled?: boolean; open?: boolean; onopen?: () => void
  } = $props()
  const id = $props.id()
  let trigger: HTMLButtonElement
  let box: HTMLElement
  /** What is inside stays until the box has faded. */
  let filled = $state(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  let place = $state('')

  /** Under its button, and never past the edge of the window: a button at the right opens to the left. */
  function placeBox() {
    const r = trigger.getBoundingClientRect()
    const w = box.offsetWidth
    const h = r.bottom > innerHeight * 0.7
      ? `bottom:${innerHeight - r.top + 6}px;max-height:${r.top - 14}px;`
      : `top:${r.bottom + 6}px;max-height:${innerHeight - r.bottom - 14}px;`
    const at = align === 'end' ? r.right - w : align === 'middle' ? (r.left + r.right - w) / 2 : r.left
    place = `${h}left:${Math.max(8, Math.min(at, innerWidth - 8 - w))}px;`
  }

  function before(e: ToggleEvent) {
    open = e.newState === 'open'
    clearTimeout(timer)
    if (!open) {
      timer = setTimeout(() => (filled = false), 200)
      return
    }
    onopen?.()
    filled = true
  }

  /** Shown, the box has its width: it goes beside its button and no further than the window's edge. */
  function shown(e: ToggleEvent) {
    if (e.newState === 'open') void tick().then(() => { if (open) placeBox() })
  }
  const close = () => box.hidePopover()
</script>

<button type="button" class={kind} bind:this={trigger} popovertarget={id} {disabled} {title} aria-label={name} aria-expanded={open}>{@render button()}</button>
<div {id} popover class="scroll" bind:this={box} style={place} onbeforetoggle={before} ontoggle={shown} role="group" aria-label={name ?? title}>
  {#if filled}{@render children(close)}{/if}
</div>

<style>
  div {
    position: fixed; inset: auto; margin: 0; padding: 6px; border: 0; border-radius: 14px; max-width: calc(100vw - 16px);
    color: inherit; background: var(--panel); box-shadow: var(--shadow); opacity: 0; translate: 0 -6px; scale: 0.98;
    transition: opacity 0.18s var(--out), translate 0.18s var(--out), scale 0.18s var(--out), display 0.18s, overlay 0.18s;
    transition-behavior: allow-discrete;
  }
  div:popover-open { opacity: 1; translate: 0 0; scale: 1; }
  @starting-style { div:popover-open { opacity: 0; translate: 0 -6px; scale: 0.98; } }
  @media (prefers-reduced-motion: reduce) { div, div:popover-open { translate: none; scale: none; transition-duration: 0.1s; } }
</style>
