<script module lang="ts">
  export type PairTab = 'rules' | 'aspects'
</script>

<script lang="ts">
  import { app, divisions } from '../lib/app.svelte'
  import Aspects from '../components/Aspects.svelte'

  let { names, tab }: { names: [string, string]; tab: PairTab } = $props()
  const { result } = app.pair
</script>

{#if !result.value}
  <p class="none">เลือกให้ครบสองคน</p>
{:else if tab === 'rules'}
  <p class="small mute note">คนที่ 1 คือ {names[0]}<br />คนที่ 2 คือ {names[1]}</p>
  {#each divisions as d (d.value)}
    <h2>{d.text}</h2>
    <dl>
      {#each result.value.rules.filter((r) => r.division === d.value) as r (r.key)}
        <div class="rule" data-rule={r.key} data-met={r.met}>
          <dt>{r.name}</dt><dd class={r.met ? 'met' : 'mute'}>{r.met ? 'เข้าเกณฑ์' : 'ไม่เข้าเกณฑ์'}</dd>
          <dd class="small mute">{r.a} กับ {r.b}{#if r.relation}<br />{r.relation}{/if}</dd>
          {#if r.met}<dd class="text">{r.text}</dd>{/if}
        </div>
      {:else}
        <div><dd class="small mute">ยังไม่พบเกณฑ์จากตำราไทยสำหรับเทียบสองคนในจักรนี้</dd></div>
      {/each}
    </dl>
  {/each}
  <p class="mute small note">ไม่เข้าเกณฑ์ไม่ได้แปลว่าไม่ดี และตำราไม่มีคะแนนรวม</p>
{:else}
  <p class="small mute note">ดาวของ {names[0]} ถึงดาวของ {names[1]} ในราศีจักร</p>
  <Aspects aspects={result.value.aspects} label="มุมระหว่างสองดวง" none="ไม่มีดาวทำมุมกันระหว่างสองดวง" />
{/if}

<style>
  .note { padding: 4px 8px 6px; overflow-wrap: anywhere; }
  h2 { padding: 12px 8px 2px; font-size: 13px; font-weight: 600; }
  dl { padding: 0 8px; }
  dl > div { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0 12px; padding: 7px 0; border-bottom: 1px solid var(--line); }
  dd.small, dd.text { grid-column: 1 / -1; }
  dt, .met { font-weight: 600; }
</style>
