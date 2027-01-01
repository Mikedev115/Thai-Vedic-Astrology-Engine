<script lang="ts">
  import { app } from '../lib/app.svelte'
  import { zoom } from '../lib/zoom.svelte'
  import Icon from './Icon.svelte'
  import Popover from './Popover.svelte'
</script>

<Popover kind="low" name="เมนูเพิ่มเติม" title="เมนูเพิ่มเติม">
  {#snippet button()}<Icon name="more" /><span>เพิ่มเติม</span>{/snippet}
  {#snippet children(close)}
    <div class="menu">
      <div class="line" role="group" aria-label="ขนาดหน้าจอ">ขนาดหน้าจอ
        <span>
          <button type="button" class="tool" aria-label="ย่อ" title="ย่อ (Ctrl -)" disabled={zoom.smallest} onclick={() => zoom.step(-1)}>−</button>
          <button type="button" class="percent tab" title="กลับเป็น 100% (Ctrl 0)" onclick={() => zoom.set(100)}>{zoom.percent}%</button>
          <button type="button" class="tool" aria-label="ขยาย" title="ขยาย (Ctrl +)" disabled={zoom.largest} onclick={() => zoom.step(1)}>+</button>
        </span>
      </div>
      <hr />
      <button type="button" class="line" onclick={() => { close(); app.importing = true }}>นำเข้าจากโปรแกรมเดิม</button>
      <button type="button" class="line" onclick={() => { close(); app.updater.show() }}>เกี่ยวกับโปรแกรมและอัปเดต <span class="mute">รุ่น {app.updater.version}</span></button>
    </div>
  {/snippet}
</Popover>

<style>
  .menu { width: 250px; }
  .line { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 34px; padding: 0 10px; border-radius: 9px; }
  button.line:hover { background: var(--soft); }
  .line > span { display: flex; align-items: center; }
  div.line { padding-right: 2px; }
  .percent { width: 46px; text-align: center; }
  hr { height: 1px; margin: 5px 10px; border: 0; background: var(--line); }
  @media (max-width: 760px) {
    .line { min-height: 44px; }
  }
</style>
