<script lang="ts" generics="T extends string">
  // A choice of one, built on radio buttons, so the arrow keys work by themselves.
  // A light slides under the chosen one.
  let { label, options, value = $bindable(), disabled = false, wide = false, onchange }: {
    label: string; options: { value: T; text: string }[]; value: T; disabled?: boolean; wide?: boolean; onchange?: (value: T) => void
  } = $props()
  const id = $props.id()
  let light = $state({ x: 0, width: 0 })

  function follow(box: HTMLElement) {
    void value
    void options
    const place = () => {
      const on = box.querySelector<HTMLElement>('label:has(:checked)')
      if (on?.offsetWidth) light = { x: on.offsetLeft, width: on.offsetWidth }
    }
    place()
    const size = new ResizeObserver(place) // also when it comes into view, or its font does
    size.observe(box)
    return () => size.disconnect()
  }
</script>

<fieldset class={{ wide }} {disabled} {@attach follow}>
  <legend class="sr">{label}</legend>
  <i style:width="{light.width}px" style:transform="translateX({light.x}px)"></i>
  {#each options as o (o.value)}
    <label>
      <input type="radio" name={id} value={o.value} bind:group={value} onchange={() => onchange?.(o.value)} />
      <span>{o.text}</span>
    </label>
  {/each}
</fieldset>

<style>
  fieldset { position: relative; display: inline-flex; padding: 2px; border-radius: 9px; background: var(--soft); }
  .wide { display: flex; }
  .wide label { flex: 1; }
  i { position: absolute; top: 2px; left: 0; height: 28px; border-radius: 7px; background: var(--raise); box-shadow: 0 1px 3px rgb(0 0 0 / 0.14); transition: transform 0.32s var(--out), width 0.32s var(--out); }
  label { position: relative; cursor: pointer; }
  input { position: absolute; inset: 0; margin: 0; opacity: 0; cursor: pointer; }
  span { display: grid; place-items: center; height: 28px; padding: 0 11px; border-radius: 7px; color: var(--mute); white-space: nowrap; transition: color 0.2s; }
  .wide span { padding: 0 4px; }
  label:hover span { color: var(--ink); }
  input:checked + span { color: var(--ink); font-weight: 600; }
  input:focus-visible + span { outline: 2px solid var(--ink); }
  fieldset:disabled { opacity: 0.6; }
  @media (max-width: 760px) {
    i { height: 44px; }
    span { height: 44px; }
  }
  @media (prefers-reduced-motion: reduce) { i { transition: none; } }
</style>
