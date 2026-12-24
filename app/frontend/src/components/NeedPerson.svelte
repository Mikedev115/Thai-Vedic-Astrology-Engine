<script lang="ts">
  import { app } from '../lib/app.svelte'

  // Shown where a screen needs a natal chart first.
  let { text }: { text: string } = $props()
</script>

<section class="tile">
  <h2>ยังไม่ได้เลือกดวง</h2>
  <p class="mute">{text}</p>
  <div class="row">
    <button class="pill main" onclick={() => app.go('natal')}>กรอกข้อมูลเกิด</button>
    <button class="pill" onclick={() => app.go('library')}>เลือกจากคลังดวง</button>
  </div>
</section>

<style>
  .row { margin-top: 20px; }
</style>
