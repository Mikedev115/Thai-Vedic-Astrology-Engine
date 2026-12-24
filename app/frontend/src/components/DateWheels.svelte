<script lang="ts">
  import { fromCE } from '../lib/birth'
  import { MAX_YEAR, MIN_YEAR, MONTHS, buddhist, daysIn, pad2, type Clock } from '../lib/time'
  import PickWheel from './PickWheel.svelte'

  // Day, month and Buddhist year, and the time when it is wanted. Every date on it exists.
  let { value, withTime = false, label, onchange }: {
    value: Clock; withTime?: boolean; label: string; onchange: (c: Clock) => void
  } = $props()

  /** The 31st that a shorter month cut: turning on from January over February to March brings it back. */
  let cut: { from: number; to: number } | null = null
  function set(change: Partial<Clock>) {
    const c = { ...value, ...change }
    const day = change.day ?? (cut?.to === value.day ? cut.from : value.day)
    const to = Math.min(day, daysIn(c.year, c.month))
    cut = to < day ? { from: day, to } : null
    onchange({ ...c, day: to })
  }
  /** Four digits make a year; 1992 is taken as 2535. */
  const year = (n: number) => (fromCE(n) ?? n) - 543
</script>

<div class="wheels" role="group" aria-label={label}>
  <PickWheel label="วันที่" min={1} count={daysIn(value.year, value.month)} value={value.day} onchange={(day) => set({ day })} />
  <PickWheel label="เดือน" min={1} count={12} width={1.9} text={(m) => MONTHS[m - 1]} value={value.month} onchange={(month) => set({ month })} />
  <PickWheel label="ปี พ.ศ." min={MIN_YEAR} count={MAX_YEAR - MIN_YEAR + 1} loop={false} width={1.25} text={(y) => String(buddhist(y))} digits={year}
    value={value.year} onchange={(y) => set({ year: y })} />
  {#if withTime}
    <i></i>
    <PickWheel label="ชั่วโมง" count={24} text={pad2} value={value.hour} onchange={(hour) => set({ hour })} />
    <i>:</i>
    <PickWheel label="นาที" count={60} text={pad2} value={value.minute} onchange={(minute) => set({ minute })} />
  {/if}
</div>

<style>
  .wheels { position: relative; display: flex; flex: none; height: 158px; padding: 0 6px; border-radius: 12px; background: var(--soft); }
  .wheels::before {
    content: ''; position: absolute; inset: 64px 5px auto; height: 30px; border-radius: 8px;
    background: var(--raise); box-shadow: 0 1px 3px rgb(0 0 0 / 0.12);
  }
  i { position: relative; display: grid; place-items: center; flex: none; width: 12px; font-style: normal; font-weight: 600; }
</style>
