<script lang="ts">
  import { app } from '../lib/app.svelte'
  import { draftOf } from '../lib/birth'
  import { personName } from '../lib/text'
  import { birthLine } from '../lib/time'
  import type { BirthData, Division } from '../lib/types'
  import Aspects from '../components/Aspects.svelte'
  import BirthForm from '../components/BirthForm.svelte'
  import Dasha from '../components/Dasha.svelte'
  import Dial from '../components/Dial.svelte'
  import LibraryTrouble from '../components/LibraryTrouble.svelte'
  import PlanetTable from '../components/PlanetTable.svelte'
  import Problem from '../components/Problem.svelte'
  import Segmented from '../components/Segmented.svelte'
  import TaksaGrid from '../components/TaksaGrid.svelte'
  import Wheel from '../components/Wheel.svelte'
  import Yogas from '../components/Yogas.svelte'

  const view = $derived(app.view)
  const chart = $derived(view?.chart)
  const birth = $derived(chart?.birth)

  let division = $state<'d1' | 'd3' | 'd9'>('d1')
  const divisions: { value: 'd1' | 'd3' | 'd9'; text: string }[] = [
    { value: 'd1', text: 'ราศีจักร' }, { value: 'd3', text: 'ตรียางค์จักร' }, { value: 'd9', text: 'นวางค์จักร' },
  ]
  const wheel = $derived<Division | undefined>(chart?.[division])

  let heading = $state<HTMLElement>()

  async function calculate(b: BirthData) {
    const first = !app.view
    if (await app.calculate(b)) {
      if (first) app.formOpen = false
      if (app.screen !== 'natal') return
      window.scrollTo(0, 0)
      heading?.focus()
    }
  }

  let asNew = false
  function save(newOne = asNew) {
    asNew = newOne
    void app.save(newOne)
  }

  const tanu = $derived(view?.tanuSet)
</script>

{#if view && chart && birth}
  <section class="head">
    <div>
      <h1 tabindex="-1" bind:this={heading}>{personName(birth)}</h1>
      <p class="lead">{birthLine(birth)} <span class="whole">{birth.place}</span></p>
    </div>
    <div class="row">
      <button class="pill quiet" onclick={() => app.startNew()}>ดวงใหม่</button>
      <button class="pill" aria-expanded={app.formOpen} onclick={() => (app.formOpen = !app.formOpen)}>แก้ไขข้อมูลเกิด</button>
      {#if app.stored && !app.saved}
        <button class="pill" disabled={app.saving || app.natal.busy} onclick={() => save(true)}>บันทึกเป็นดวงใหม่</button>
      {/if}
      <button class="pill" disabled={app.saving || app.natal.busy || app.saved} onclick={() => save(false)} data-save>
        {app.saving ? 'กำลังบันทึก…' : app.saved ? 'บันทึกแล้ว' : app.stored ? 'บันทึกการแก้ไข' : 'บันทึก'}
      </button>
      <button class="pill main" onclick={() => app.exporter.open({ report: 'natal', a: birth, b: null, at: null, scan: null })}>ส่งออก</button>
    </div>
  </section>
{:else}
  <section>
    <h1>เริ่มดวงใหม่</h1>
    <p class="lead">ใส่วัน เวลา และสถานที่เกิด หรือ<button class="link" onclick={() => app.go('library')}>เปิดดวงจากคลัง</button></p>
  </section>
{/if}

{#if app.kept || (app.saveError && app.trouble)}
  <LibraryTrouble retry={() => save()} />
{:else}
  <Problem text={app.saveError} />
{/if}

{#if app.formOpen || !view}
  <section class="tile" aria-label="ข้อมูลเกิด">
    <!-- A new form for a new person, so old complaints do not stay. -->
    {#key app.draft}
      <BirthForm bind:draft={app.draft} busy={app.natal.busy ? 'กำลังคำนวณ…' : app.saving ? 'กำลังบันทึก…' : ''} submit="คำนวณดวง" onsubmit={calculate} />
    {/key}
    {#if birth && app.formOpen}
      <p class="undo"><button class="link small" onclick={() => { app.draft = draftOf(birth); app.natal.error = ''; app.formOpen = false }}>ปิดและคืนค่าเดิม</button></p>
    {/if}
  </section>
{/if}

<Problem text={app.natal.error} />

{#if view && chart}
  <div class={['stack', { busy: app.natal.busy }]} aria-busy={app.natal.busy}>
    <section class="tile sky" aria-label="จักรราศี">
      <div class="dial"><Dial d1={chart.d1} d9={chart.d9} selected={app.selected} onselect={(b) => (app.selected = b)} /></div>
      <div class="wheels">
        <Wheel name="ราศีจักร" placements={chart.d1.placements} selected={app.selected} />
        <Wheel name="นวางค์จักร" placements={chart.d9.placements} selected={app.selected} />
        <Wheel name="ตรียางค์จักร" placements={chart.d3.placements} selected={app.selected} />
      </div>
    </section>

    <section class="tile">
      <h2>ตำแหน่งดาว</h2>
      <PlanetTable rows={view.rows} selected={app.selected} onselect={(b) => (app.selected = b)} />
      {#if tanu}
        <p class="mute tanu">ตนุเศษคือ{app.names.bodies[tanu.body]} จาก {tanu.firstCount} × {tanu.secondCount} = {tanu.product} หารด้วย 7 เหลือเศษ {tanu.remainder}</p>
      {/if}
    </section>

    <div class="split pair">
      {#if chart.taksa}
        <section class="tile taksa">
          <h2>ทักษา</h2>
          <TaksaGrid places={chart.taksa.places} centre={`เกิด\n${chart.taksa.birthDayName}`} />
          <p class="more"><button class="link" onclick={() => app.go('taksa')}>ดูทักษาทั้งหมด</button></p>
        </section>
      {/if}
      <section class="tile dasha"><Dasha {chart} /></section>
    </div>

    {#if wheel}
      <section class="tile">
        <div class="choose">
          <h2>มุมสัมพันธ์และโยค</h2>
          <Segmented label="จักรที่ใช้" options={divisions} bind:value={division} />
        </div>
        <div class="split two">
          <div><h3>มุมสัมพันธ์</h3><Aspects aspects={wheel.aspects} selected={app.selected} none="ไม่มีดาวทำมุมกันในระยะที่กำหนด" /></div>
          <div><h3>โยค</h3><Yogas yogas={wheel.yogas} /></div>
        </div>
      </section>
    {/if}
  </div>
{/if}

<style>
  .sky { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 28px; }
  .dial { flex: 999 1 640px; min-width: 0; }
  .wheels { flex: 1 1 220px; min-width: 0; display: flex; flex-wrap: wrap; justify-content: center; gap: 20px; }
  .tanu { margin-top: 18px; }
  .pair { align-items: stretch; }
  .taksa { flex: 1 1 360px; display: flex; flex-direction: column; }
  .dasha { flex: 1.4 1 420px; }
  .more { margin-top: 16px; }
  .choose { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 20px; margin-bottom: 20px; }
  .two > div { flex: 1 1 400px; min-width: 0; }
  .two h3 { margin-bottom: 12px; }
  .undo { margin-top: 12px; }
</style>
