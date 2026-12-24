<script lang="ts">
  import { app } from '../lib/app.svelte'
  import { buddhist, clockAt, shortDate } from '../lib/time'
  import type { Chart } from '../lib/types'
  import Bars, { type Bar } from './Bars.svelte'

  let { chart }: { chart: Chart } = $props()

  const now = Date.now()
  const zone = $derived(chart.birth.timezone)
  const ms = (t: string) => new Date(t).getTime()
  const running = (p: { start: string; end: string }) => ms(p.start) <= now && now < ms(p.end)
  const year = (t: string) => buddhist(clockAt(t, zone).year)

  const bars = $derived<Bar[]>(chart.dashas.map((d) => ({
    body: d.lord,
    years: (ms(d.end) - ms(d.start)) / 31_557_600_000,
    range: `${year(d.start)}–${year(d.end)}`,
    now: running(d),
    sub: (d.sub ?? []).map((s) => ({ body: s.lord, range: shortDate(clockAt(s.start, zone)), now: running(s) })),
  })))
  const current = $derived(chart.dashas.find(running))
</script>

<h2>มหาทศา{current ? app.names.bodies[current.lord] : ''}</h2>
<Bars {bars} longest={20} inner="ดาวแทรกและวันที่เริ่ม" />
