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
    display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px;
    padding: 14px 18px; border-radius: 16px; box-shadow: inset 0 0 0 2px var(--ink); font-weight: 600;
  }
  p { min-width: 0; overflow-wrap: anywhere; }
</style>
