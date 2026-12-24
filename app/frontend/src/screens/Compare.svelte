<script lang="ts">
  import { app } from '../lib/app.svelte'
  import { number, personName } from '../lib/text'
  import { birthLine } from '../lib/time'
  import Aspects from '../components/Aspects.svelte'
  import PersonPicker from '../components/PersonPicker.svelte'
  import Problem from '../components/Problem.svelte'
  import Wheel from '../components/Wheel.svelte'

  const { pair } = app
  const { result } = pair
  const [a, b] = $derived(pair.people)

  const names = $derived.by(() => {
    if (!result.value) return ['', '']
    const both = [personName(result.value.a.chart.birth), personName(result.value.b.chart.birth)]
    return both[0] === both[1] ? [`${both[0]} (1)`, `${both[1]} (2)`] : both
  })
</script>

<section class="head">
  <div>
    <h1>ดวงสมพงษ์</h1>
    <p class="lead">เลือกสองคน แล้วโปรแกรมจะเทียบดวงให้ทันที</p>
  </div>
  <div class="row">
    <button class="pill" disabled={!a && !b} onclick={() => pair.swap()}>สลับฝ่าย</button>
    <button class="pill main" disabled={!result.value || result.busy}
      onclick={() => app.exporter.open({ report: 'compare', a: a!, b, at: null, scan: null })}>ส่งออก</button>
  </div>
</section>

<div class="split pickers">
  <PersonPicker title="คนที่ 1" note="ฝ่ายชายตามตำรา" person={a} gone={pair.gone[0]} onpick={(p) => pair.choose(0, p)} />
  <PersonPicker title="คนที่ 2" note="ฝ่ายหญิงตามตำรา" person={b} gone={pair.gone[1]} onpick={(p) => pair.choose(1, p)} />
</div>

<Problem text={result.error} retry={() => pair.compare()} />
{#if result.busy && !result.value}<p class="mute" role="status">กำลังเทียบดวง…</p>{/if}

{#if result.value}
  {const v = $derived(result.value)}
  <div class={['stack', { busy: result.busy }]} aria-busy={result.busy}>
    <section class="tile wheels" aria-label="ราศีจักรของทั้งสองคน">
      {#each [v.a, v.b] as side, i (i)}
        <div>
          <Wheel name={names[i]} placements={side.chart.d1.placements} max={420} />
          <p class="mute">{birthLine(side.chart.birth)}</p>
        </div>
      {/each}
    </section>

    <section class="tile">
      <h2>คะแนนสมพงษ์</h2>
      <div class="split score">
        <p class="total"><b>{number(v.score.total)}</b> <span class="mute">จาก {number(v.score.max)}</span></p>
        <div class="scroll-x parts">
          <table class="t">
            <thead><tr><th scope="col">หัวข้อ</th><th scope="col">{names[0]}</th><th scope="col">{names[1]}</th><th scope="col" class="bar"></th><th scope="col">คะแนน</th></tr></thead>
            <tbody>
              {#each v.score.kootas as k (k.key)}
                <tr>
                  <th scope="row">{k.name}</th><td>{k.a || '–'}</td><td>{k.b || '–'}</td>
                  <td class="bar" aria-hidden="true"><span class="track"><span style:width="{(k.score / k.max) * 100}%"></span></span></td>
                  <td class="points">{number(k.score)} / {number(k.max)}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </div>
      <p class="mute small note">ลำดับฝ่ายชายและฝ่ายหญิงมีผลเฉพาะคะแนนวรรณะ</p>
    </section>

    <section class="tile">
      <h2>มุมระหว่างสองดวง</h2>
      <Aspects aspects={v.aspects} headA="ดาวของ {names[0]}" headB="ดาวของ {names[1]}" none="ไม่มีดาวทำมุมกันระหว่างสองดวง" />
    </section>
  </div>
{/if}

<style>
  .pickers { align-items: stretch; }
  .pickers > :global(*) { flex: 1 1 400px; }
  .wheels { display: flex; flex-wrap: wrap; justify-content: space-evenly; gap: 28px; }
  .wheels > div { flex: 1 1 300px; max-width: 420px; text-align: center; }
  .wheels :global(figcaption) { font-size: 19px; }
  .score { align-items: center; }
  .total { flex: 1 1 220px; font-size: 28px; }
  .total b { display: block; font-size: 112px; line-height: 1.05; font-weight: 600; letter-spacing: -0.03em; }
  .parts { flex: 3 1 560px; min-width: 0; }
  .t thead th { white-space: normal; overflow-wrap: anywhere; }
  .bar { width: 26%; min-width: 90px; }
  .track { display: block; height: 14px; border-radius: 99px; background: var(--bg); }
  .track span { display: block; height: 14px; border-radius: 99px; background: var(--ink); }
  .points { text-align: right; font-variant-numeric: tabular-nums; }
  .t thead th:last-child { text-align: right; white-space: nowrap; }
  .note { margin-top: 18px; }
</style>
