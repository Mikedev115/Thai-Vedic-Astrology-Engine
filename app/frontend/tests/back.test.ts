import { expect, it } from 'vitest'
import { handleBackWith, type BackState } from '../src/lib/mobile/back'

function make(over: Partial<BackState> = {}) {
  const log: string[] = []
  const state: BackState = {
    sheet: null,
    closeSheet: () => { log.push('closeSheet'); state.sheet = null },
    exporter: { what: null, close: () => { log.push('exporter.close'); state.exporter.what = null } },
    updater: { shown: false, close: () => { log.push('updater.close'); state.updater.shown = false } },
    importing: false,
    drawer: false,
    inDetail: false,
    showDetail: (on) => { log.push(`showDetail ${on}`); state.inDetail = on },
    selected: null,
    screen: 'natal',
    go: (screen) => { log.push(`go ${screen}`); state.screen = screen },
    ...over,
  }
  return { state, log }
}

it('closes the layers from the top one at a time: sheet, exporter, updater, import', () => {
  const { state, log } = make({
    sheet: { kind: 'new' }, importing: true, drawer: true, inDetail: true, selected: 'Sun', screen: 'sky',
    exporter: { what: { report: 'natal' }, close() { log.push('exporter.close'); state.exporter.what = null } },
    updater: { shown: true, close() { log.push('updater.close'); state.updater.shown = false } },
  })
  expect(handleBackWith(state)).toBe(true)
  expect(log).toEqual(['closeSheet'])
  expect([state.sheet, !!state.exporter.what, state.updater.shown, state.importing]).toEqual([null, true, true, true])

  expect(handleBackWith(state)).toBe(true)
  expect(log).toEqual(['closeSheet', 'exporter.close'])
  expect(state.updater.shown).toBe(true)

  expect(handleBackWith(state)).toBe(true)
  expect(log).toEqual(['closeSheet', 'exporter.close', 'updater.close'])
  expect(state.importing).toBe(true)

  expect(handleBackWith(state)).toBe(true)
  expect(state.importing).toBe(false)
  expect([state.drawer, state.inDetail, state.selected, state.screen]).toEqual([true, true, 'Sun', 'sky'])
})

it('closes the library next', () => {
  const { state, log } = make({ drawer: true, inDetail: true, selected: 'Sun', screen: 'pair' })
  expect(handleBackWith(state)).toBe(true)
  expect(state.drawer).toBe(false)
  expect(log).toEqual([])
  expect([state.inDetail, state.selected, state.screen]).toEqual([true, 'Sun', 'pair'])
})

it('leaves the detail page next', () => {
  const { state, log } = make({ inDetail: true, selected: 'Sun', screen: 'sky' })
  expect(handleBackWith(state)).toBe(true)
  expect(log).toEqual(['showDetail false'])
  expect([state.inDetail, state.selected, state.screen]).toEqual([false, 'Sun', 'sky'])
})

it('lets go of the chosen body next', () => {
  const { state, log } = make({ selected: 'Mars', screen: 'sky' })
  expect(handleBackWith(state)).toBe(true)
  expect(state.selected).toBeNull()
  expect(log).toEqual([])
  expect(state.screen).toBe('sky')
})

it('returns to the natal screen next', () => {
  for (const screen of ['sky', 'pair']) {
    const { state, log } = make({ screen })
    expect(handleBackWith(state)).toBe(true)
    expect(log).toEqual(['go natal'])
    expect(state.screen).toBe('natal')
  }
})

it('says there is nothing left to close on the natal screen', () => {
  const { state, log } = make()
  expect(handleBackWith(state)).toBe(false)
  expect(log).toEqual([])
})
