<script module lang="ts">
  import { badgeRadius, decanateLord, dialAngle, labelOffset, navamsaLord, polar, rays, ringSpots, signAngle, spread, tangent } from '../lib/geometry'

  const circles = [394, 382, 350, 272, 236]
  const fine = rays(360, 382, 388) + rays(72, 382, 394)
  const cells = rays(108, 350, 382) + rays(27, 272, 350) + rays(36, 236, 272) + rays(12, 176, 236)
  const edges = rays(12, 382, 404)
  const navamsas = Array.from({ length: 108 }, (_, i) => ({ body: navamsaLord(i), a: dialAngle(((i + 0.5) * 10) / 3) }))
  const decanates = Array.from({ length: 36 }, (_, i) => ({ body: decanateLord(i), a: dialAngle(i * 10 + 5) }))
  const mansions = Array.from({ length: 27 }, (_, i) => dialAngle(((i + 0.5) * 40) / 3))
</script>

<script lang="ts">
  import { app } from '../lib/app.svelte'
  import { degrees } from '../lib/text'
  import type { Body, Division, Placement } from '../lib/types'
  import Cross from './Cross.svelte'

  // จักรราศีวิภาค. With transit, a second ring outside carries the outlined badges.
  let { d1, d9, transit = null, selected = null, onselect }: {
    d1: Division; d9: Division; transit?: Placement[] | null
    selected?: Body | null; onselect: (body: Body | null) => void
  } = $props()

  const DOTS = 382

  interface Mark {
    body: Body; tag: string; outline: boolean; text: string; tip: string; lead: string
    dot: [number, number]; badge: [number, number]; label: [number, number] | null
  }

  function around(placements: Placement[], dots: number, badges: (at: number) => number, labelled: boolean, outline: boolean): Mark[] {
    return spread(placements, labelled ? 5.85 : 4.4).map((b) => {
      const p = placements.find((x) => x.body === b.body)!
      const a = dialAngle(b.at)
      const offset = labelOffset(b.at)
      const r = badges(b.at) + b.tier * (labelled ? 2 * offset - 4 : 38)
      const text = degrees(p.degreeInSign)
      const elbow = polar(dialAngle(b.longitude), dots + 16)
      const badge = polar(a, r)
      const dot = polar(dialAngle(b.longitude), dots)
      return {
        body: b.body, tag: (outline ? 't' : 'n') + b.body, outline, text, dot, badge,
        tip: `${app.names.bodies[b.body]}${outline ? 'จร' : ''} ${app.names.signs[b.sign - 1]} ${text}`,
        lead: `M${dot}L${elbow}L${badge}`, label: labelled ? polar(a, r + offset) : null,
      }
    })
  }

  const natal = $derived(around(d1.placements, DOTS, badgeRadius, !transit, false))
  const outer = $derived(Math.max(483, ...natal.map((m) => Math.hypot(m.badge[0] - 500, m.badge[1] - 500))))
  const ring2 = $derived(transit ? outer + 32 : 0)
  const moving = $derived(transit ? around(transit, ring2, () => ring2 + 58, true, true) : [])
  const marks = $derived([...natal, ...moving])

  // The drawing grows only on the side where a crowded sign or the second ring needs it.
  const box = $derived.by(() => {
    let [left, right, top, bottom] = transit ? Array(4).fill(ring2 + 84) : [575, 575, 530, 530]
    for (const m of marks) {
      const [x, y] = m.label ?? m.badge
      left = Math.max(left, 500 - x + 34, 500 - m.badge[0] + 24)
      right = Math.max(right, x - 500 + 34, m.badge[0] - 500 + 24)
      top = Math.max(top, 500 - y + 20, 500 - m.badge[1] + 24)
      bottom = Math.max(bottom, y - 500 + 20, m.badge[1] - 500 + 24)
    }
    return `${500 - left} ${500 - top} ${left + right} ${top + bottom}`
  })

  const toggle = (body: Body) => onselect(selected === body ? null : body)
  function key(e: KeyboardEvent, body: Body) {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    toggle(body)
  }
</script>

{#snippet arc(text: string, a: number, r: number, size: number, weight: number, fill: string)}
  {const [x, y] = $derived(polar(a, r))}
  <text {x} {y} font-size={size} font-weight={weight} {fill} transform="rotate({tangent(a)} {x} {y})">{text}</text>
{/snippet}

<svg class={{ wide: !!transit }} viewBox={box} role="group" aria-label={transit ? 'จักรราศี วงในคือดวงกำเนิด วงนอกคือดาวจร' : 'จักรราศีวิภาคพร้อมตำแหน่งดาว ฤกษ์ ตรียางค์ และนวางค์'}>
  <g aria-hidden="true">
    {#each circles as r (r)}<circle cx="500" cy="500" {r} fill="none" stroke="var(--line)" stroke-width="1.5" />{/each}
    <path d={fine} fill="none" stroke="var(--mute)" />
    <path d={cells} fill="none" stroke="var(--line)" stroke-width="1.5" />
    <path d={edges} fill="none" stroke="var(--ink)" stroke-width="2.5" />
    {#if transit}
      <circle cx="500" cy="500" r={ring2} fill="none" stroke="var(--line)" stroke-width="1.5" />
      <path d={rays(12, ring2 - 9, ring2 + 9)} fill="none" stroke="var(--ink)" stroke-width="2.5" />
    {/if}
    {#each navamsas as n, i (i)}{@render arc(app.names.numerals[n.body], n.a, 366, 15, 400, 'var(--mute)')}{/each}
    {#each mansions as a, i (i)}
      {@render arc(app.names.nakshatras[i], a, 331, 14.5, 400, 'var(--mute)')}
      {@render arc(app.names.rerks[i % 9], a, 302, 16, 600, 'var(--ink)')}
    {/each}
    {#each decanates as d, i (i)}{@render arc(app.names.numerals[d.body], d.a, 254, 18, 500, 'var(--ink)')}{/each}
    {#each ringSpots(d9.placements) as s (s.body)}
      {#if s.body === selected && !transit}
        {const [x, y] = $derived(polar(s.angle, s.r))}
        <circle cx={x} cy={y} r={s.size * 0.62} fill="var(--line)" />
      {/if}
      {@render arc(app.names.numerals[s.body], s.angle, s.r, s.body === 'Lagna' ? s.size * 0.86 : s.size,
        s.body === 'Lagna' ? 700 : 500, s.body === selected && !transit ? 'var(--ink)' : 'var(--mute)')}
    {/each}
    <Cross c={500} r={176} h={36} size={31} gap={28} placements={d1.placements} selected={transit ? null : selected} />
    <text x="500" y="489" font-size="17" font-weight="500" fill="var(--ink)">ราศี</text>
    <text x="500" y="511" font-size="17" font-weight="500" fill="var(--ink)">จักร</text>
    {#each marks as m (m.tag)}
      <path d={m.lead} fill="none" stroke="var(--ink)" stroke-width={m.body === selected ? 2.5 : 1.5} opacity={m.body === selected ? 1 : 0.45} />
    {/each}
    <g class="halo">
      {#each app.names.signs as name, i (i)}
        {const [x, y] = $derived(polar(signAngle(i + 1), 425))}
        <text {x} y={y - 11} font-size="20" font-weight="700" fill="var(--ink)">{name}</text>
        <text {x} y={y + 13} font-size="18" fill="var(--mute)">{app.names.houses[(i + 13 - d1.lagnaSign) % 12]}</text>
      {/each}
    </g>
  </g>
  {#each marks as m (m.tag)}
    {const on = $derived(m.body === selected)}
    <circle cx={m.dot[0]} cy={m.dot[1]} r="5" fill={m.outline ? 'var(--panel)' : 'var(--ink)'} stroke="var(--ink)" stroke-width="2" aria-hidden="true" />
    {#if m.label}
      <text class="halo" x={m.label[0]} y={m.label[1]} font-size="18" font-weight={on ? 700 : 500} fill="var(--ink)" aria-hidden="true">{m.text}</text>
    {/if}
    <!-- The same choice as the button in the table row, so both can be reached by keyboard. -->
    <g class="badge" role="button" tabindex="0" aria-pressed={on} aria-label={m.tip} data-badge={m.tag}
      onclick={() => toggle(m.body)} onkeydown={(e) => key(e, m.body)}>
      <title>{m.tip}</title>
      <circle cx={m.badge[0]} cy={m.badge[1]} r="22" fill="transparent" />
      <circle class="ring" cx={m.badge[0]} cy={m.badge[1]} r="22.5" fill="none" stroke="var(--ink)" stroke-width="2.5" opacity={on ? 1 : 0} />
      <circle cx={m.badge[0]} cy={m.badge[1]} r={m.outline ? 16 : 17} fill={m.outline ? 'var(--panel)' : 'var(--ink)'} stroke="var(--ink)" stroke-width={m.outline ? 2 : 0} />
      <text x={m.badge[0]} y={m.badge[1] + 1} font-size={m.body === 'Lagna' ? 17 : 21} font-weight="700"
        fill={m.outline ? 'var(--ink)' : 'var(--panel)'}>{app.names.numerals[m.body]}</text>
    </g>
  {/each}
</svg>

<style>
  svg { display: block; width: 100%; max-width: 940px; margin: 0 auto; }
  svg.wide { max-width: 1120px; }
  text { text-anchor: middle; dominant-baseline: central; }
  .halo { stroke: var(--panel); stroke-width: 7; stroke-linejoin: round; paint-order: stroke; }
  .badge { cursor: pointer; outline: none; }
  .badge text { pointer-events: none; }
  .badge:hover .ring { opacity: 0.45; }
  .badge[aria-pressed='true'] .ring { opacity: 1; }
  .badge:focus-visible .ring { opacity: 1; stroke-width: 5; }
</style>
