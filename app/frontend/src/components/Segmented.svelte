<script lang="ts" generics="T extends string">
  // A choice of one, built on radio buttons, so the arrow keys work by themselves.
  let { label, options, value = $bindable(), disabled = false, onchange }: {
    label: string; options: { value: T; text: string }[]; value: T; disabled?: boolean; onchange?: (value: T) => void
  } = $props()
  const id = $props.id()
</script>

<fieldset {disabled}>
  <legend class="sr">{label}</legend>
  {#each options as o (o.value)}
    <label>
      <input type="radio" name={id} value={o.value} bind:group={value} onchange={() => onchange?.(o.value)} />
      <span>{o.text}</span>
    </label>
  {/each}
</fieldset>

<style>
  fieldset { display: inline-flex; flex-wrap: wrap; padding: 4px; border-radius: 26px; background: var(--bg); }
  label { position: relative; cursor: pointer; }
  input { position: absolute; inset: 0; margin: 0; opacity: 0; cursor: pointer; }
  span { display: grid; place-items: center; min-height: 38px; padding: 0 18px; border-radius: 99px; color: var(--mute); }
  input:checked + span { background: var(--ink); color: var(--panel); font-weight: 600; }
  input:focus-visible + span { outline: 3px solid var(--ink); outline-offset: 3px; }
  fieldset:disabled { opacity: 0.6; }
</style>
