<script lang="ts">
  import { untrack } from 'svelte'
  import { ceSuggestion, checkDate, checkTime, whole, type Errors } from '../lib/birth'
  import { MONTHS, buddhist, momentOf, pad2, sameClock, type Clock } from '../lib/time'

  // A date with an optional time. It reports only real dates, and follows value
  // when that is set from outside. While something else is typed, problem says
  // what is wrong: value is then not what the fields show, so nobody may use it.
  // With a zone, a time that the clocks jumped over is wrong too.
  let { label, value, withTime = false, zone, disabled = false, problem = $bindable(''), onchange }: {
    label: string; value: Clock; withTime?: boolean; zone?: string; disabled?: boolean; problem?: string; onchange: (c: Clock) => void
  } = $props()

  const id = $props.id()
  const text = (c: Clock) => ({
    day: String(c.day), month: String(c.month), year: String(buddhist(c.year)), hour: pad2(c.hour), minute: pad2(c.minute),
  })
  // svelte-ignore state_referenced_locally
  let typed = $state(text(value))
  // svelte-ignore state_referenced_locally
  let last = value
  let left = $state(false)

  $effect(() => {
    // An echo of what was just typed must not rewrite it, such as 5 into 05.
    if (sameClock(value, last) && !untrack(() => first)) return
    last = value
    typed = text(value)
  })

  const errors = $derived.by<Errors>(() => {
    const e = { ...checkDate(typed), ...(withTime ? checkTime(typed) : {}) }
    if (Object.keys(e).length || !zone || momentOf(reading(), zone)) return e
    return { hour: 'ไม่มีเวลานี้ในวันนั้น เพราะเขตเวลานี้ปรับนาฬิกาไปข้างหน้า' }
  })
  const first = $derived(Object.values(errors)[0] ?? '')
  const ce = $derived(ceSuggestion(typed.year))

  const reading = (): Clock => ({
    year: whole(typed.year) - 543, month: whole(typed.month), day: whole(typed.day),
    hour: whole(typed.hour), minute: whole(typed.minute),
  })

  $effect(() => { problem = first })

  function change() {
    if (first) return
    const c = reading()
    if (sameClock(c, last)) return
    last = c
    onchange(c)
  }
  function leave(e: FocusEvent) {
    if (!(e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null)) left = true
  }
</script>

{#snippet part(field: 'day' | 'year' | 'hour' | 'minute', name: string)}
  <label class="label {field}">{name}
    <input class="fld" type="text" inputmode="numeric" autocomplete="off" maxlength="6" {disabled} data-part={field}
      bind:value={typed[field]} oninput={change}
      aria-invalid={left && field in errors} aria-describedby={left && first ? `${id}-wrong` : undefined} />
  </label>
{/snippet}

<fieldset onfocusin={() => (left = false)} onfocusout={leave}>
  <legend class="sr">{label}</legend>
  <div class="fields">
    {@render part('day', 'วันที่')}
    <label class="label month">เดือน
      <select class="fld" {disabled} bind:value={typed.month} onchange={change} data-part="month">
        {#each MONTHS as m, i (m)}<option value={String(i + 1)}>{m}</option>{/each}
      </select>
    </label>
    {@render part('year', 'ปี พ.ศ.')}
    {#if withTime}{@render part('hour', 'ชั่วโมง')}{@render part('minute', 'นาที')}{/if}
  </div>
  {#if left && first}
    <p class="wrong" id="{id}-wrong" role="alert">{first}
      {#if ce}<button type="button" class="link small" onclick={() => { typed.year = String(ce); change() }}>ใช้ พ.ศ. {ce}</button>{/if}
    </p>
  {/if}
</fieldset>

<style>
  .fields { display: flex; flex-wrap: wrap; gap: 10px; }
  .label { width: 76px; }
  .label.month { width: 150px; }
  .label.year { width: 92px; }
</style>
