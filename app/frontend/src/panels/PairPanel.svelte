<script lang="ts">
  import { app } from '../lib/app.svelte'
  import Aspects from '../components/Aspects.svelte'

  let { names }: { names: [string, string] } = $props()
  const { result } = app.pair
</script>

<div class="part"><h3>มุมระหว่างสองดวง</h3></div>
{#if result.value}
  <p class="small mute note">ดาวของ {names[0]} ถึงดาวของ {names[1]}</p>
  <Aspects aspects={result.value.aspects} label="มุมระหว่างสองดวง" none="ไม่มีดาวทำมุมกันระหว่างสองดวง" />
{:else}
  <p class="none">เลือกให้ครบสองคน</p>
{/if}

<style>
  .note { padding: 0 8px 6px; overflow-wrap: anywhere; }
</style>
