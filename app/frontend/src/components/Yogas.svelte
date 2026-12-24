<script lang="ts">
  import { app } from '../lib/app.svelte'
  import type { Body, Division, Yoga } from '../lib/types'
  import Num from './Num.svelte'
  import Wheel from './Wheel.svelte'

  // The yogas of one wheel. The chosen one is shown on the wheel, with the reasons of the engine under it.
  let { division, name }: { division: Division; name: string } = $props()

  const yogas = $derived(division.yogas ?? [])
  // The lagna lord is a reading, not a combination, so it opens the page.
  const lead = $derived(yogas.find((y) => y.name.startsWith('ตนุลัคน์สถิต')))
  /** Matches of the same rule stand together under one name. */
  const parts = $derived([true, false].map((thai) => {
    const rules: Yoga[][] = []
    for (const y of yogas) {
      if (y === lead || y.thai !== thai) continue
      const same = rules.find(([r]) => r.name === y.name && r.effect === y.effect && r.good === y.good)
      if (same) same.push(y)
      else rules.push([y])
    }
    return { title: thai ? 'เกณฑ์ไทย' : 'โยคจากตำราอินเดีย', rules }
  }).filter((p) => p.rules.length))

  let picked = $state.raw<Yoga>()
  const shown = $derived(picked ?? yogas[0])

  const names = (y: Yoga) => (y.bodies ?? []).map((b) => app.names.bodies[b]).join(' ')
  const houseOf = (b: Body) => division.placements.find((p) => p.body === b)!.house
  /** Every house a yoga stands in: two after an exchange. */
  const houses = (y: Yoga) => [...new Set((y.bodies ?? []).map(houseOf))]
</script>

{#if shown}
  <div class="duo">
    <div>
      {#if lead}
        <button type="button" class="lead" aria-pressed={shown === lead} onclick={() => (picked = lead)} data-yoga>
          <span class="big" aria-hidden="true">{app.names.numerals[lead.bodies![0]]}</span>
          <span><b>{lead.effect}</b><span class="mute">ตนุลัคน์{names(lead)} อยู่เรือน{app.names.houses[lead.house - 1]}</span></span>
        </button>
      {/if}
      {#each parts as p (p.title)}
        <section>
          <h3>{p.title}</h3>
          {#each p.rules as rule, i (i)}
            <div class="yoga">
              <div>
                <h4>{rule[0].name}{#if !rule[0].good}<span class="chip">ควรระวัง</span>{/if}</h4>
                <p>{rule[0].effect}</p>
              </div>
              <div>
                {#each rule as y, k (k)}
                  <button type="button" class="hit" aria-pressed={shown === y} onclick={() => (picked = y)} data-yoga>
                    <span class="nums">{#each y.bodies ?? [] as b (b)}<Num body={b} />{/each}</span>
                    <b>{names(y)}</b>
                    <span class="where">เรือน{houses(y).map((h) => app.names.houses[h - 1]).join(' – ')}</span>
                  </button>
                {/each}
              </div>
            </div>
          {/each}
        </section>
      {/each}
    </div>
    <div class="look">
      <div class="wheel"><Wheel {name} placements={division.placements} focus={{ bodies: [...(shown.bodies ?? []), ...shown.with], houses: houses(shown), lords: shown.lords }} /></div>
      <div class="why" aria-live="polite" data-why>
        <h2>{shown.name}</h2>
        <ul>{#each shown.reasons as r, i (i)}<li>{r}</li>{/each}</ul>
        {#if shown.note}<p class="mute small">{shown.note}</p>{/if}
      </div>
    </div>
  </div>
{:else}<p class="none">ไม่พบโยคในจักรนี้</p>{/if}

<style>
  .duo { display: grid; grid-template-columns: minmax(0, 1fr) 400px; align-items: start; gap: 48px; }
  .look { position: sticky; top: 0; }
  .wheel { width: min(100%, max(240px, calc(100cqh - 250px))); margin: 0 auto; }

  .lead { display: grid; grid-template-columns: 48px minmax(0, 1fr); align-items: center; gap: 12px; width: 100%; padding: 12px; border-radius: 14px; transition: background 0.15s; }
  .lead b { display: block; font-size: 17px; font-weight: 600; line-height: 1.4; text-wrap: balance; }
  .big { font-size: 52px; font-weight: 700; line-height: 1; text-align: center; translate: 0 -7px; }

  section { margin-top: 26px; }
  h3 { padding: 0 12px 6px; }
  .yoga { display: grid; grid-template-columns: 210px minmax(0, 1fr); gap: 0 16px; padding: 9px 0 9px 12px; border-top: 1px solid var(--line); }
  .yoga > div { padding: 7px 0; }
  h4 { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 8px; margin: 0; font-size: 15px; font-weight: 600; line-height: 1.4; }
  h4 + p { font-size: 13px; color: var(--mute); text-wrap: pretty; }
  .hit { display: grid; grid-template-columns: 58px minmax(0, 1fr) auto; align-items: center; gap: 12px; width: 100%; min-height: 44px; padding: 5px 12px; border-radius: 11px; transition: background 0.15s; }
  .nums { display: flex; justify-content: flex-end; gap: 3px; }
  .hit b { font-weight: 500; }
  .where { color: var(--mute); }
  .hit[aria-pressed='true'] .where { color: var(--ink); }
  .hit:hover, .lead:hover, .hit[aria-pressed='true'], .lead[aria-pressed='true'] { background: var(--soft); }

  .why { margin-top: 14px; padding: 0 6px; }
  .why h2 { font-size: 15px; }
  .why ul { margin: 6px 0 8px; }
  .why li { position: relative; padding: 3px 0 3px 18px; }
  .why li::before { content: ''; position: absolute; top: 11px; left: 4px; width: 5px; height: 5px; border-radius: 50%; background: var(--ink); }

  @container stage (max-width: 1080px) {
    .duo { grid-template-columns: minmax(0, 1fr) 320px; gap: 24px; }
    .yoga { grid-template-columns: minmax(0, 1fr); }
    .yoga > div:first-child { padding-bottom: 0; }
    .yoga > div:last-child { margin-left: -12px; }
    .nums { justify-content: flex-start; }
  }
  @container stage (max-width: 700px) {
    .duo { grid-template-columns: minmax(0, 1fr); }
    .look { position: static; order: -1; }
    .wheel { max-width: 340px; }
  }
</style>
