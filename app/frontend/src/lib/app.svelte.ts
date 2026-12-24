// What more than one screen needs to know.
import { api, messageOf } from './api'
import { birthKey, draftOf, edited, emptyDraft, sameBirth, type Draft } from './birth'
import { Exporter } from './exporter.svelte'
import { Pair } from './pair.svelte'
import { Task } from './task.svelte'
import { personName } from './text'
import { loadZone } from './time'
import { Updater } from './updater.svelte'
import type { BirthData, Body, ChartView, LibraryStatus, Names } from './types'

export type Screen = 'natal' | 'compare' | 'transit' | 'taksa' | 'library'

const blank: Names = {
  signs: [], houses: [], nakshatras: [], rerks: [],
  bodies: {} as Names['bodies'], numerals: {} as Names['numerals'],
}

/** A chart on screen, and whose it is: the number of the person changes with the person, saved or not. */
interface Opened { who: number; view: ChartView }

class AppState {
  screen = $state<Screen>('natal')
  names = $state.raw<Names>(blank)
  mock = $state(false)

  /** The person on the natal, transit and Taksa screens. */
  natal = new Task<Opened>({ keep: true })
  draft = $state<Draft>(emptyDraft())
  /** The person in the form; the chart on screen can still be of the one before. */
  #who = 0
  formOpen = $state(true)
  selected = $state<Body | null>(null)
  /** The person as stored, to know whether there is anything to save. */
  stored = $state.raw<BirthData | null>(null)
  saving = $state(false)
  #failed = $state.raw<{ birth: BirthData; text: string } | null>(null)

  pair = new Pair()
  exporter = new Exporter()
  updater = new Updater()

  people = new Task<BirthData[]>()
  search = $state('')
  library = new Task<LibraryStatus>()
  /** Where a damaged chart file was put. */
  kept = $state('')

  notice = $state('')
  #noticeTimer: ReturnType<typeof setTimeout> | undefined

  get view() { return this.natal.value?.view ?? null }
  get saved() {
    return !!this.view && !!this.stored && this.stored.id === this.view.chart.birth.id &&
      sameBirth(this.stored, this.view.chart.birth)
  }
  /** Something would be lost if the program closed now. */
  get unsaved() {
    return (!!this.view && !this.saved) || edited(this.draft, this.view?.chart.birth ?? this.stored) ||
      this.pair.people.some((p) => p && !p.id)
  }
  /** Changes when results for the person on screen are no longer theirs; not by saving or renaming. */
  get key() {
    const opened = this.natal.value
    return opened ? `${opened.who} ${birthKey(opened.view.chart.birth)}` : ''
  }
  /** Why the chart on screen could not be saved. */
  get saveError() { return this.#failed && this.#failed.birth === this.view?.chart.birth ? this.#failed.text : '' }
  /** What is wrong with the file of saved charts, if anything. */
  get trouble() { return this.library.value && this.library.value.state !== 'ok' ? this.library.value : null }

  go(screen: Screen) {
    this.screen = screen
    window.scrollTo(0, 0)
  }

  say(text: string, ms = 4000) {
    this.notice = ''
    clearTimeout(this.#noticeTimer)
    // Cleared first, so that the same message is announced twice.
    this.#noticeTimer = setTimeout(() => {
      this.notice = text
      this.#noticeTimer = setTimeout(() => (this.notice = ''), ms)
    }, 30)
  }

  async calculate(b: BirthData): Promise<boolean> {
    const who = this.#who
    const opened = await this.natal.run(async () => {
      const [view] = await Promise.all([api.Read(b), loadZone(b.timezone, (zone) => api.ZoneOffsets(zone))])
      return { who, view }
    })
    if (!opened) return false
    this.selected = null
    return true
  }

  /** Opens a saved person; edit shows the form too. */
  async open(b: BirthData, edit = false) {
    if (!b.id || b.id !== this.draft.id) this.#who++
    this.draft = draftOf(b)
    this.stored = b
    this.formOpen = edit
    this.go('natal')
    if (await this.calculate(b) || !this.natal.error) return
    this.natal.value = null // the chart of somebody else
    this.formOpen = true
  }

  startNew() {
    this.#who++
    this.natal.reset()
    this.stored = null
    this.selected = null
    this.draft = emptyDraft()
    this.formOpen = true
  }

  #setBirth(birth: BirthData) {
    const opened = this.natal.value
    if (opened) this.natal.value = { ...opened, view: { ...opened.view, chart: { ...opened.view.chart, birth } } }
  }

  /** Saves the chart on screen. */
  async save(asNew: boolean) {
    const birth = this.view?.chart.birth
    if (!birth || this.saving || this.natal.busy) return
    if (!birth.name) {
      this.#failed = { birth, text: 'ใส่ชื่อในข้อมูลเกิดแล้วกดคำนวณดวงก่อนบันทึก' }
      this.formOpen = true
      return
    }
    this.saving = true
    this.say('') // the word of the save before must not stand beside a failure
    try {
      const saved = await api.SavePerson({ ...birth, id: asNew ? 0 : birth.id })
      // The user may have moved on to another chart in the meantime.
      if (this.view?.chart.birth === birth) {
        this.#setBirth(saved)
        if (this.natal.value!.who === this.#who) {
          this.stored = saved
          this.draft.id = saved.id
        }
      }
      this.#changed(saved.id, saved)
      this.say(`บันทึก ${personName(saved)} แล้ว`)
      void this.loadPeople()
    } catch (e) {
      const text = messageOf(e)
      await this.checkLibrary()
      this.#failed = { birth, text }
      if (this.view?.chart.birth !== birth) this.say(`บันทึก ${personName(birth)} ไม่สำเร็จ ${text}`, 10_000)
    } finally {
      this.saving = false
    }
  }

  /** Deletes a saved chart; one on screen stays there, as one that is not saved. */
  async remove(b: BirthData) {
    await api.DeletePerson(b.id)
    this.#changed(b.id, null)
    void this.loadPeople()
  }

  /** Brings every copy of a saved chart up to date; now is null for a deleted one. */
  #changed(id: number, now: BirthData | null) {
    if (this.stored?.id === id) this.stored = now
    if (!now) this.#unsave(id)
    this.pair.changed(id, now)
  }

  /** The person in the form and on screen loses this id. */
  #unsave(id: number) {
    if (this.draft.id === id) this.draft.id = 0
    const birth = this.view?.chart.birth
    if (birth?.id === id) this.#setBirth({ ...birth, id: 0 })
  }

  async loadPeople() {
    const search = this.search
    await this.people.run(() => api.People(search))
    if (this.people.error) await this.checkLibrary()
  }

  checkLibrary() {
    return this.library.run(() => api.LibraryStatus())
  }

  /** Puts a damaged chart file aside. The new library is empty, so nobody is saved any more. */
  async resetLibrary() {
    const status = await api.ResetLibrary()
    this.library.reset()
    this.library.value = status
    this.kept = status.kept
    this.#failed = null
    this.stored = null
    this.#unsave(this.draft.id)
    if (this.view) this.#unsave(this.view.chart.birth.id)
    this.pair.unlink()
    void this.loadPeople()
  }
}

export const app = new AppState()
