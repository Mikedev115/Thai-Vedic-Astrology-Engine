<script lang="ts">
  import { untrack } from 'svelte'
  import { api } from '../lib/api'
  import { app } from '../lib/app.svelte'
  import { whole } from '../lib/birth'
  import { KALAKINI, yearPlaces } from '../lib/taksa'
  import { Task } from '../lib/task.svelte'
  import { personName } from '../lib/text'
  import { birthClock, birthLine, birthdayAfter, buddhist, clockAt, fullYears, shortDate, step } from '../lib/time'
  import type { NameCheck } from '../lib/types'
  import Bars, { type Bar } from '../components/Bars.svelte'
  import NeedPerson from '../components/NeedPerson.svelte'
  import Num from '../components/Num.svelte'
  import Problem from '../components/Problem.svelte'
  import TaksaGrid from '../components/TaksaGrid.svelte'

  const chart = $derived(app.view?.chart)
  const taksa = $derived(chart?.taksa)
  const birth = $derived(chart?.birth)

  // The running age today, in the birth timezone.
  const lived = $derived(birth ? fullYears(birthClock(birth), clockAt(Date.now(), birth.timezone)) : 0)
  const oldest = $derived(taksa?.ages.length ?? 1)
  let typedAge = $state('1')
  let nameText = $state('')
  const names = new Task<NameCheck>()
  let timer: ReturnType<typeof setTimeout> | undefined

  // A new person starts at the present age and with the own name.
  // A renamed one keeps what was typed, unless that is still the old name.
  let shownFor = ''
  let ownName = ''
  $effect(() => {
    if (!birth) return
    const fresh = app.key !== shownFor
    if (!fresh && birth.name === ownName) return
    const untouched = untrack(() => nameText) === ownName
    shownFor = app.key
    ownName = birth.name
    if (fresh) typedAge = String(Math.min(lived + 1, oldest))
    if (!fresh && !untouched) return
    if (fresh) names.reset()
    nameText = birth.name
    untrack(checkName)
  })

  const age = $derived(whole(typedAge))
  const reading = $derived(taksa?.ages.find((a) => a.age === age))
  const year = $derived(taksa && reading ? yearPlaces(taksa, reading) : [])
  const bad = $derived(year.find((p) => p.name === KALAKINI))

  const span = $derived.by(() => {
    if (!birth || !reading) return ''
    const from = birthdayAfter(birthClock(birth), reading.age - 1)
    const to = step(birthdayAfter(birthClock(birth), reading.age), 'day', -1)
    return `${shortDate(from)} ถึง ${shortDate(to)}`
  })

  const periods = $derived.by<Bar[]>(() => {
    if (!birth || !app.view) return []
    const c = clockAt(Date.now(), birth.timezone)
    const last = birthdayAfter(birthClock(birth), lived)
    const days = (Date.UTC(c.year, c.month - 1, c.day) - Date.UTC(last.year, last.month - 1, last.day)) / 86_400_000
    const now = lived + Math.min(0.999, Math.max(0, days / 365.25))
    const at = (x: number) => `${Math.floor(x + 1e-9)} ปี ${Math.floor(((x + 1e-9) % 1) * 12)} เดือน`
    return app.view.lifePeriods.map((p) => ({
      body: p.body, years: p.endAge - p.startAge, now: p.startAge <= now && now < p.endAge,
      range: `อายุ ${p.startAge}–${p.endAge} (พ.ศ. ${buddhist(birth.year + p.startAge)})`,
      sub: (p.sub ?? []).map((s) => ({ body: s.body, range: `อายุ ${at(s.startAge)}`, now: s.startAge <= now && now < s.endAge })),
    }))
  })

  function checkName() {
    clearTimeout(timer)
    const [text, b] = [nameText.trim(), birth]
    if (!text || !b) names.reset()
    else void names.run(() => api.CheckName(text, b))
  }
  function type() {
    clearTimeout(timer)
    timer = setTimeout(checkName, 180)
  }
  const move = (by: number) => (typedAge = String(Math.min(oldest, Math.max(1, (age || 1) + by))))
</script>

<section>
  <h1>ทักษา</h1>
  {#if birth}<p class="lead">{personName(birth)} {birthLine(birth)}</p>{/if}
</section>

{#if !taksa || !birth}
  <NeedPerson text="ทักษานับจากวันเกิด เปิดดวงของคนที่ต้องการดูก่อน" />
{:else}
  <div class="split same">
    <section class="tile grid-tile">
      <h2>ทักษาเดิม</h2>
      <TaksaGrid places={taksa.places} centre={`เกิด\n${taksa.birthDayName}`} />
      {#if taksa.beforeSunrise}
        <p class="mute note">เกิดก่อน 06:00 น. ทักษาจึงนับเป็นวันก่อนหน้า คือ{taksa.birthDayName}</p>
      {/if}
    </section>
    <section class="tile meaning">
      <h2>ความหมายและอักษร</h2>
      <dl>
        {#each taksa.places as p (p.name)}
          <div class={{ bad: p.name === KALAKINI }}>
            <dt><Num body={p.body} bare outline={p.name === KALAKINI} /> {p.name}</dt>
            <dd><p>{p.meaning}</p><p class="letters">{p.letters.join(' ')}</p></dd>
          </div>
        {/each}
      </dl>
    </section>
  </div>

  <section class="tile">
    <h2>ทักษาจรตามอายุ</h2>
    <div class="age">
      <button class="pill quiet" onclick={() => move(-1)} disabled={!(age > 1)} aria-label="อายุน้อยลง 1 ปี">−</button>
      <label class="label">อายุย่าง
        <input class="fld" type="text" inputmode="numeric" maxlength="3" autocomplete="off" bind:value={typedAge} aria-invalid={!reading} data-field="age" />
      </label>
      <button class="pill quiet" onclick={() => move(1)} disabled={!(age < oldest)} aria-label="อายุมากขึ้น 1 ปี">+</button>
      {#if age !== lived + 1 && lived < oldest}
        <button class="pill" onclick={() => (typedAge = String(lived + 1))}>อายุปัจจุบัน</button>
      {/if}
    </div>
    {#if reading && bad}
      <div class="split year" aria-live="polite">
        <div class="reading">
          <p class="mute">{span}</p>
          <dl class="facts">
            <div><dt>ดาวประจำปี</dt><dd><Num body={reading.body} /></dd></div>
            <div><dt>ตกภูมิเดิม</dt><dd><b>{reading.place}</b></dd></div>
            <div><dt>กาลกิณีจร</dt><dd><Num body={bad.body} outline /></dd></div>
            <div><dt>อักษรที่ควรเลี่ยงในปีนี้</dt><dd>{bad.letters.join(' ')}</dd></div>
          </dl>
          {#if reading.centre}
            <p class="centre">ปีนี้ตกกลางตาราง จึงใช้{app.names.bodies[reading.body]}เป็นบริวารจรแทน</p>
          {/if}
          <p>ภูมิ{reading.place}คือ{taksa.places.find((p) => p.name === reading.place)?.meaning}</p>
        </div>
        <div class="grid-tile"><TaksaGrid places={year} suffix="จร" centre={`อายุย่าง\n${reading.age}`} /></div>
      </div>
    {:else}
      <p class="wrong">อายุย่างต้องเป็น 1 ถึง {oldest}</p>
    {/if}
  </section>

  <div class="split same">
    <section class="tile life">
      <h2>ทักษาเสวยอายุ</h2>
      <Bars bars={periods} longest={21} rangeWidth={186} inner="ดาวแทรกและอายุที่เริ่ม" />
    </section>
    <section class="tile check">
      <h2>ตรวจชื่อ</h2>
      <label class="label">ชื่อที่ต้องการตรวจ
        <input class="fld" type="text" autocomplete="off" spellcheck="false" maxlength="200" bind:value={nameText} oninput={type} data-field="check-name" />
      </label>
      <Problem text={names.error} retry={checkName} />
      {#if names.value}
        {const n = $derived(names.value)}
        {const kala = $derived(n.places.find((p) => p.name === KALAKINI))}
        <div class={['verdict', { busy: names.busy, has: n.hasKalakini }]} aria-live="polite">
          <p><b>{n.hasKalakini ? `มีอักษรกาลกิณี ${kala?.letters?.join(' ')}` : 'ไม่มีอักษรกาลกิณี'}</b></p>
          {#if n.firstConsonant}<p>พยัญชนะแรก {n.firstConsonant} อยู่ในภูมิ{n.firstPlace}</p>{/if}
        </div>
        <dl class="found">
          {#each n.places as p (p.name)}
            <div class={{ none: !p.count }}><dt>{p.name}</dt><dd>{p.letters?.length ? p.letters.join(' ') : '–'}</dd><dd class="mute">{p.count ? `${p.count} ตัว` : ''}</dd></div>
          {/each}
        </dl>
        {#if n.unknown?.length}<p class="mute small">ไม่ใช่อักษรไทย จึงไม่ได้นับ: {n.unknown.join(' ')}</p>{/if}
      {:else if !nameText.trim()}
        <p class="mute note">พิมพ์ชื่อเพื่อดูว่าอักษรแต่ละตัวตกภูมิใด</p>
      {/if}
    </section>
  </div>
{/if}

<style>
  .same { align-items: stretch; }
  .grid-tile { flex: 1 1 360px; min-width: 0; display: flex; flex-direction: column; }
  .meaning { flex: 1.6 1 460px; }
  .note { margin-top: 16px; }
  .meaning dl > div { display: grid; grid-template-columns: 150px minmax(0, 1fr); gap: 4px 16px; padding: 12px 0; border-bottom: 1px solid var(--line); }
  .meaning dl > div:first-child { padding-top: 0; }
  .meaning dl > div:last-child { border-bottom: 0; }
  .meaning dt { display: flex; align-items: center; gap: 10px; font-weight: 600; height: fit-content; }
  .letters { font-weight: 600; letter-spacing: 0.06em; }
  .age { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 10px; margin-bottom: 22px; }
  .age .label { width: 110px; }
  .age .fld { text-align: center; font-weight: 600; }
  .age .pill { min-height: 48px; }
  .year { align-items: center; }
  .reading { flex: 1.4 1 400px; min-width: 0; display: flex; flex-direction: column; gap: 14px; }
  .facts { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 16px; }
  .facts dt { font-size: 14px; color: var(--mute); }
  .facts dd { margin-top: 4px; }
  .centre { padding: 12px 16px; border-radius: 16px; background: var(--bg); }
  .life { flex: 1.3 1 480px; }
  .check { flex: 1 1 360px; }
  .verdict { margin: 18px 0; padding: 14px 18px; border-radius: 16px; background: var(--bg); }
  .verdict.has { background: none; box-shadow: inset 0 0 0 2px var(--ink); }
  .verdict b { font-size: 19px; }
  .found > div { display: grid; grid-template-columns: 96px minmax(0, 1fr) auto; gap: 12px; padding: 7px 0; }
  .found dd:nth-of-type(1) { font-weight: 600; }
  .found .none { color: var(--mute); }
</style>
