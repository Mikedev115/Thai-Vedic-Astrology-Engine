<script lang="ts">
  import { aspectName, byOrb, degrees } from '../lib/text'
  import type { Aspect, Body } from '../lib/types'
  import Num from './Num.svelte'

  // Aspects as a table, nearest first. The A side can be outlined (transits).
  let { aspects, headA = 'ดาว', headB = 'กับดาว', none, outline = false, selected = null }: {
    aspects: Aspect[] | null; headA?: string; headB?: string; none: string; outline?: boolean; selected?: Body | null
  } = $props()

  const list = $derived(byOrb(aspects))
</script>

{#if list.length}
  <div class="scroll-x">
    <table class="t">
      <thead><tr><th scope="col">{headA}</th><th scope="col">มุม</th><th scope="col">{headB}</th><th scope="col">ห่างจากมุมพอดี</th></tr></thead>
      <tbody>
        {#each list as a (a.a + a.b)}
          <tr class={{ on: a.a === selected || a.b === selected }}>
            <td><Num body={a.a} {outline} /></td>
            <td><b>{aspectName(a.angle)}</b> <span class="mute">{a.angle}°</span></td>
            <td><Num body={a.b} /></td>
            <td>{degrees(a.orb)}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
{:else}
  <p class="mute">{none}</p>
{/if}

<style>
  tr.on > * { background: var(--bg); }
  tr.on > :first-child { border-radius: 12px 0 0 12px; }
  tr.on > :last-child { border-radius: 0 12px 12px 0; }
  .t thead th { white-space: normal; }
</style>
