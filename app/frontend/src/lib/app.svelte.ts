// What more than one screen needs to know.
import { api, messageOf } from './api'
import { birthKey, blankForm, check, formOf, sameBirth, sameForm, type Form } from './birth'
import { TaksaDesk } from './desk.svelte'
import { Exporter } from './exporter.svelte'
import { Pair, type Side } from './pair.svelte'
import { Search } from './search.svelte'
import { Sky } from './sky.svelte'
import { Task } from './task.svelte'
import { personName } from './text'
import { loadZone } from './time'
import { Updater } from './updater.svelte'
import type { BirthData, Body, ChartView, LibraryStatus, Names } from './types'

export type Screen = 'sky' | 'natal' | 'pair' | 'taksa'
export type Division = 'd1' | 'd3' | 'd9'

const blank: Names = {
  signs: [], houses: [], nakshatras: [], rerks: [],
  bodies: {} as Names['bodies'], numerals: {} as Names['numerals'],
}

/** A chart on screen, and whose it is: the number of the person changes with the person, saved or not. */
interface Opened { who: number; view: ChartView; stored: BirthData | null }

/** The sheet with the data of a birth: for a new chart, for the one on screen, or for one side of a comparison. */
export interface Sheet { kind: 'new' | 'edit' | 'side'; side: Side; form: Form; needName: boolean }

class AppState {
  screen = $state<Screen>('sky')
  names = $state.raw<Names>(blank)
  mock = $state(false)

  /** The person on the natal and Taksa screens, and the one the sky is compared with. */
  natal = new Task<Opened>({ keep: true })
  #who = 0
  /** A person who could not be opened. */
  lost = $state.raw<BirthData | null>(null)
  /** The sky is read on the houses of the person. */
  against = $state(true)
  division = $state<Division>('d1')
  full = $state(false)
  selected = $state<Body | null>(null)
  saving = $state(false)
  #failed = $state.raw<{ birth: BirthData; text: string } | null>(null)

  sheet = $state<Sheet | null>(null)
  /** A new chart whose sheet was closed half-way. */
  #unfinished = $state.raw<Form | null>(null)

  sky = new Sky()
  search = new Search()
  taksa = new TaksaDesk()
  pair = new Pair()
  exporter = new Exporter()
  updater = new Updater()

  people = new Task<BirthData[]>()
  find = $state('')
  library = new Task<LibraryStatus>()
  /** Where a damaged chart file was put. */
  kept = $state('')
  importing = $state(false)
  /** The library lies over the page in a narrow window. */
  drawer = $state(false)

  notice = $state('')
  #noticeTimer: ReturnType<typeof setTimeout> | undefined

  get view() { return this.natal.value?.view ?? null }
  get birth() { return this.view?.chart.birth ?? null }
  /** The person as stored, to know whether there is anything to save. */
  get stored() { return this.natal.value?.stored ?? null }
  get saved() { return !!this.birth && !!this.stored && this.stored.id === this.birth.id && sameBirth(this.stored, this.birth) }
  /** Whose houses the sky is read on. */
  get companion() { return this.against ? this.birth : null }
  /** Something would be lost if the program closed now. */
  get unsaved() { return (!!this.view && !this.saved) || !!this.#unfinished || this.pair.people.some((p) => p && !p.id) }
  /** Changes when results for the person on screen are no longer theirs; not by saving or renaming. */
  get key() {
    const opened = this.natal.value
    return opened ? `${opened.who} ${birthKey(opened.view.chart.birth)}` : ''
  }
  /** Why the chart on screen could not be saved. */
  get saveError() { return this.#failed && this.#failed.birth === this.birth ? this.#failed.text : '' }
  /** What is wrong with the file of saved charts, if anything. */
  get trouble() { return this.library.value && this.library.value.state !== 'ok' ? this.library.value : null }

  go(screen: Screen) {
    this.screen = screen
    this.selected = null
    if (screen !== 'sky' && this.sky.playing) this.sky.play(false)
    if (screen === 'pair' && !this.pair.people[0] && !this.pair.people[1] && this.birth) this.pair.choose(0, this.birth)
    this.#openFirst()
  }

  /** A screen that needs a person starts with the newest one of the library. */
  #openFirst() {
    const first = this.people.value?.[0]
    if (first && (this.screen === 'natal' || this.screen === 'taksa') && !this.view && !this.natal.busy && !this.lost && !this.find) void this.open(first)
  }

  say(text: string, ms = 3000) {
    this.notice = ''
    clearTimeout(this.#noticeTimer)
    // Cleared first, so that the same message is announced twice.
    this.#noticeTimer = setTimeout(() => {
      this.notice = text
      this.#noticeTimer = setTimeout(() => (this.notice = ''), ms)
    }, 30)
  }

  async #calculate(b: BirthData, who: number, stored: BirthData | null): Promise<boolean> {
    const opened = await this.natal.run(async () => {
      const [view] = await Promise.all([api.Read(b), loadZone(b.timezone, (zone) => api.ZoneOffsets(zone))])
      return { who, view, stored }
    })
    if (!opened) return false
    this.lost = null
    this.selected = null
    return true
  }

  /** Opens a saved person on the screen that is there. */
  async open(b: BirthData): Promise<boolean> {
    const same = !!b.id && b.id === this.birth?.id
    const who = same ? this.natal.value!.who : ++this.#who
    this.against = true
    if (await this.#calculate(b, who, b)) return true
    if (this.natal.error) {
      this.natal.value = null // the chart of somebody else
      this.lost = b
      if (this.screen === 'sky') this.screen = 'natal' // that is where the error is told
    }
    return false
  }

  /* The sheet ------------------------------------------------------------------ */

  startNew() {
    this.#show('new', this.#unfinished ?? blankForm())
  }
  async edit(b: BirthData, needName = false) {
    if (b !== this.birth && b.id !== this.birth?.id) await this.open(b)
    this.#show('edit', formOf(b.id && b.id === this.birth?.id ? this.birth! : b), 0, needName)
  }
  editSide(side: Side) {
    this.#show('side', blankForm(), side)
  }
  #show(kind: Sheet['kind'], form: Form, side: Side = 0, needName = false) {
    if (!this.lost) this.natal.error = ''
    this.drawer = false
    this.sheet = { kind, form: { ...form }, side, needName }
  }

  closeSheet() {
    const sheet = this.sheet
    if (!sheet || this.natal.busy) return
    if (sheet.kind === 'new') this.#unfinished = sameForm(sheet.form, blankForm()) ? null : $state.snapshot(sheet.form)
    if (!this.lost) this.natal.error = ''
    this.sheet = null
  }

  /** Shows the chart of the sheet, and saves it if asked to. */
  async finish(save: boolean) {
    const sheet = this.sheet
    if (!sheet || this.natal.busy || this.saving) return
    const birth = check($state.snapshot(sheet.form)).birth
    if (!birth) return
    if (save && !birth.name) {
      sheet.needName = true
      return
    }
    if (sheet.kind === 'side') {
      this.pair.choose(sheet.side, { ...birth, id: 0 })
      this.sheet = null
      return
    }
    const edited = sheet.kind === 'edit'
    const who = edited && this.natal.value ? this.natal.value.who : ++this.#who
    const stored = edited ? this.stored ?? this.lost : null
    if (!(await this.#calculate(birth, who, stored))) return
    this.sheet = null
    if (!edited) this.#unfinished = null
    this.against = true
    if (!edited && this.screen !== 'taksa') this.screen = 'natal'
    if (save) await this.save(false)
  }

  /* The library ---------------------------------------------------------------- */

  #setBirth(birth: BirthData, stored: BirthData | null) {
    const opened = this.natal.value
    if (opened) this.natal.value = { ...opened, stored, view: { ...opened.view, chart: { ...opened.view.chart, birth } } }
  }

  /** Saves the chart on screen. */
  async save(asNew: boolean) {
    const birth = this.birth
    if (!birth || this.saving || this.natal.busy) return
    if (!birth.name) return this.edit(birth, true)
    this.saving = true
    this.say('') // the word of the save before must not stand beside a failure
    try {
      const saved = await api.SavePerson({ ...birth, id: asNew ? 0 : birth.id })
      // The user may have moved on to another chart in the meantime.
      if (this.birth === birth) this.#setBirth(saved, saved)
      this.pair.changed(saved.id, saved)
      this.say(`บันทึก ${personName(saved)} แล้ว`)
      void this.loadPeople()
    } catch (e) {
      const text = messageOf(e)
      await this.checkLibrary()
      this.#failed = { birth, text }
      if (this.birth !== birth) this.say(`บันทึก ${personName(birth)} ไม่สำเร็จ ${text}`, 10_000)
    } finally {
      this.saving = false
    }
  }

  /** Deletes a saved chart; one on screen stays there, as one that is not saved. */
  async remove(b: BirthData) {
    await api.DeletePerson(b.id)
    this.#unsave(b.id)
    this.pair.changed(b.id, null)
    void this.loadPeople()
  }

  /** The person on screen loses this id. */
  #unsave(id: number) {
    if (id && this.birth?.id === id) this.#setBirth({ ...this.birth, id: 0 }, null)
    if (this.lost?.id === id) this.lost = null
  }

  async loadPeople() {
    const search = this.find
    await this.people.run(() => api.People(search))
    if (this.people.error) await this.checkLibrary()
    else this.#openFirst() // the screen was there before the library
  }

  async checkLibrary() {
    await this.library.run(() => api.LibraryStatus())
    if (this.trouble) this.drawer = true // in a narrow window nobody would see it
  }

  /** Puts a damaged chart file aside. The new library is empty, so nobody is saved any more. */
  async resetLibrary() {
    const status = await api.ResetLibrary()
    this.library.reset()
    this.library.value = status
    this.kept = status.kept
    this.#failed = null
    if (this.birth) this.#setBirth({ ...this.birth, id: 0 }, null)
    this.lost = null
    this.pair.unlink()
    void this.loadPeople()
  }
}

export const app = new AppState()
