<script lang="ts">
  // An error from Go, as it is, with a way to try again.
  let { text, retry }: { text: string; retry?: () => void } = $props()
</script>

{#if text}
  <div role="alert" class="problem">
    <p>{text}</p>
    {#if retry}<button class="pill" type="button" onclick={retry}>ลองอีกครั้ง</button>{/if}
  </div>
{/if}

<style>
  .problem {
    display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 12px;
    padding: 10px 12px; border-radius: 12px; box-shadow: inset 0 0 0 1.5px var(--ink); font-weight: 600;
  }
  p { overflow-wrap: anywhere; }
</style>
