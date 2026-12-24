<script lang="ts">
  import { api } from '../lib/api'
  import { app } from '../lib/app.svelte'
  import { emptyDraft, type Draft } from '../lib/birth'
  import { Task } from '../lib/task.svelte'
  import { personName } from '../lib/text'
  import { birthLine } from '../lib/time'
  import type { BirthData } from '../lib/types'
  import BirthForm from './BirthForm.svelte'
  import Problem from './Problem.svelte'
  import Segmented from './Segmented.svelte'

  // One person for a comparison: from the saved charts, or typed in.
  let { title, note, person, gone, onpick }: {
    title: string; note: string; person: BirthData | null; gone: string; onpick: (b: BirthData | null) => void
  } = $props()

  const id = $props.id()
  let from = $state<'saved' | 'typed'>('saved')
  let draft = $state<Draft>(emptyDraft())
  let search = $state('')
  let timer: ReturnType<typeof setTimeout> | undefined
  const people = new Task<BirthData[]>()
  async function load() {
    await people.run(() => api.People(search))
    if (people.error) void app.checkLibrary()
  }

  // Saved charts can change on other screens, so read them each time this one opens.
  $effect(() => {
    if (app.screen === 'compare') void load()
  })

  function type() {
    clearTimeout(timer)
    timer = setTimeout(load, 150)
  }
</script>

<section class="tile" aria-labelledby={id}>
  <h2 {id}>{title} <span class="mute small">{note}</span></h2>
  {#if person}
    <div class="chosen">
      <div><h3>{personName(person)}</h3><p class="mute">{birthLine(person)}</p><p class="mute">{person.place}</p></div>
      <button type="button" class="pill quiet" onclick={() => onpick(null)}>เปลี่ยน</button>
    </div>
  {/if}
  <div class="gone" role="status">{#if gone}<p><b>{gone}</b> ถูกลบออกจากคลังแล้ว เลือกคนใหม่</p>{/if}</div>
  <!-- Hidden, not removed: what was typed stays. -->
  <div hidden={!!person}>
    <Segmented label="ที่มาของ{title}" bind:value={from} options={[{ value: 'saved', text: 'จากคลังดวง' }, { value: 'typed', text: 'กรอกเอง' }]} />
    <div class="body-part" hidden={from !== 'saved'}>
      <label class="label" for="{id}-search">ค้นหาชื่อหรือสถานที่</label>
      <input id="{id}-search" class="fld" type="search" autocomplete="off" bind:value={search} oninput={type} />
      <Problem text={people.error} retry={load} />
      {#if people.error && app.trouble}
        <p><button type="button" class="link small" onclick={() => app.go('library')}>ดูรายละเอียดที่คลังดวง</button></p>
      {/if}
      <ul aria-label="ดวงที่บันทึกไว้">
        {#each people.value ?? [] as b (b.id)}
          <li><button type="button" onclick={() => onpick(b)}><b>{personName(b)}</b><span class="mute small">{birthLine(b)}</span></button></li>
        {/each}
      </ul>
      {#if people.value && !people.value.length}
        <p class="mute">{search.trim() ? 'ไม่พบดวงที่ตรงกับคำค้น' : 'ยังไม่มีดวงที่บันทึกไว้ เลือกกรอกเองได้'}</p>
      {/if}
    </div>
    <div class="body-part" hidden={from !== 'typed'}>
      <BirthForm bind:draft submit="ใช้ข้อมูลนี้" onsubmit={onpick} />
    </div>
  </div>
</section>

<style>
  .chosen { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
  .chosen > div { min-width: 0; overflow-wrap: anywhere; }
  .gone p { margin-bottom: 16px; padding: 12px 16px; border-radius: 16px; background: var(--bg); overflow-wrap: anywhere; }
  .body-part { margin-top: 16px; }
  ul { max-height: 280px; overflow-y: auto; margin: 10px -6px 0; padding: 4px 6px; }
  li button { display: flex; flex-direction: column; width: 100%; padding: 10px 12px; border-radius: 12px; text-align: left; }
  li b { font-weight: 600; overflow-wrap: anywhere; }
  li button:hover { background: var(--bg); }
</style>
