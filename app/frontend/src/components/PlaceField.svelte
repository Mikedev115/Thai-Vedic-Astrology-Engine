<script lang="ts">
  import { api } from '../lib/api'
  import { pick, placeText, renamePlace, type Draft } from '../lib/birth'
  import { Task } from '../lib/task.svelte'
  import type { Place } from '../lib/types'

  // A combobox: offline places as you type, the internet only on request.
  let { draft = $bindable(), error, disabled, onleave, onmanual }: {
    draft: Draft; error: string; disabled: boolean; onleave: () => void; onmanual: () => void
  } = $props()

  const id = $props.id()
  /** With its source, because the list of one search can still show while the other runs. */
  const found = new Task<{ list: Place[]; online: boolean }>()
  let online = $state(false)
  let open = $state(false)
  let active = $state(-1)
  /** The list is still the one of an earlier text. */
  let old = $state(false)
  let timer: ReturnType<typeof setTimeout> | undefined

  const list = $derived(found.value?.list ?? [])
  const query = $derived(draft.place.trim())

  function type(e: Event & { currentTarget: HTMLInputElement }) {
    renamePlace(draft, e.currentTarget.value)
    online = false
    active = -1
    clearTimeout(timer)
    if (!query) {
      open = false
      found.reset()
      return
    }
    open = old = true
    timer = setTimeout(() => look(api.Places), 120)
  }

  function searchOnline() {
    // The button goes away; without this the focus would leave and close the list.
    document.getElementById(id)?.focus()
    clearTimeout(timer)
    online = true
    open = true
    active = -1
    old = true
    void look(api.PlacesOnline)
  }

  async function look(search: (query: string) => Promise<Place[]>) {
    const here = online
    if (await found.run(async () => ({ list: await search(query), online: here }))) old = false
  }

  function choose(p: Place) {
    clearTimeout(timer)
    found.reset()
    pick(draft, p)
    open = false
    active = -1
  }

  function key(e: KeyboardEvent) {
    if (e.isComposing) return
    if (e.key === 'Escape' && open) {
      e.preventDefault()
      e.stopPropagation()
      open = false
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!list.length) return
      e.preventDefault()
      open = true
      const n = list.length
      active = active < 0 ? (e.key === 'ArrowDown' ? 0 : n - 1) : (active + (e.key === 'ArrowDown' ? 1 : n - 1)) % n
      document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: 'nearest' })
    } else if (e.key === 'Enter' && open && list.length) {
      e.preventDefault() // choose first, calculate with the next Enter
      if (!old || active >= 0) choose(list[Math.max(active, 0)])
    }
  }

  function leave(e: FocusEvent) {
    if ((e.currentTarget as HTMLElement).contains(e.relatedTarget as Node | null)) return
    open = false
    onleave()
  }
</script>

<div class="place" onfocusout={leave}>
  <label class="label" for={id}>สถานที่เกิด</label>
  <input {id} class="fld" type="text" role="combobox" autocomplete="off" spellcheck="false" {disabled}
    placeholder="พิมพ์ชื่ออำเภอหรือจังหวัด" value={draft.place} oninput={type} onkeydown={key}
    aria-expanded={open} aria-controls="{id}-list" aria-autocomplete="list"
    aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
    aria-invalid={!!error} aria-describedby={error ? `${id}-wrong` : undefined} data-field="place" />
  {#if open}
    <div class="drop">
      <ul id="{id}-list" role="listbox" aria-label="สถานที่ที่พบ">
        {#each list as p, i (i)}
          <!-- The keyboard works through aria-activedescendant on the input. -->
          <!-- svelte-ignore a11y_click_events_have_key_events -->
          <li id="{id}-{i}" role="option" aria-selected={i === active} onmousedown={(e) => e.preventDefault()} onclick={() => choose(p)}>
            <span>{placeText(p)}</span>
            {#if found.value?.online}<span class="mute small">{p.lat.toFixed(3)}, {p.lon.toFixed(3)}</span>{/if}
          </li>
        {/each}
      </ul>
      <div class="foot small" role="status">
        {#if found.error}{found.error}
        {:else if found.busy}กำลังค้นหา…
        {:else if found.value && !list.length}{online ? 'ไม่พบในอินเทอร์เน็ต' : 'ไม่พบอำเภอหรือเขตในไทยที่ตรงกับคำนี้ สถานที่อื่นค้นหาทางอินเทอร์เน็ตได้'}{/if}
      </div>
      <div class="ways">
        {#if !online || found.error}
          <button type="button" class="link small" disabled={found.busy} onclick={searchOnline}>ค้นหา “{query}” ทางอินเทอร์เน็ต</button>
        {/if}
        {#if found.error || (found.value && !list.length)}
          <button type="button" class="link small" onclick={() => { open = false; onmanual() }}>ใส่พิกัดเอง</button>
        {/if}
      </div>
      {#if list.length}<p class="mute small credit">{found.value?.online ? '© OpenStreetMap contributors' : 'ข้อมูลอำเภอจาก GeoNames'}</p>{/if}
    </div>
  {/if}
  {#if error}<p class="wrong" id="{id}-wrong">{error}</p>{/if}
</div>

<style>
  .place { position: relative; }
  .drop {
    position: absolute; z-index: 5; inset: 80px 0 auto; min-width: min(300px, 80vw); padding: 8px; border-radius: 16px;
    background: var(--panel); box-shadow: 0 0 0 1px var(--line), 0 16px 40px rgb(0 0 0 / 0.2);
  }
  ul { max-height: 264px; overflow-y: auto; }
  li { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 12px; padding: 10px; border-radius: 10px; cursor: pointer; }
  li:hover, li[aria-selected='true'] { background: var(--bg); }
  li[aria-selected='true'] { box-shadow: inset 0 0 0 2px var(--ink); }
  .foot:not(:empty) { padding: 8px 10px; color: var(--mute); }
  .ways { display: flex; flex-wrap: wrap; gap: 0 12px; }
  .link { padding: 8px 10px; }
  .credit { padding: 4px 10px 6px; }
</style>
