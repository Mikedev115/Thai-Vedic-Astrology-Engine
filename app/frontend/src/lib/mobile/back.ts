// The Android back button: closes what is on top, then leaves the app.
// The order is kept free of the DOM and of Svelte state so that a test can walk
// through every case.
import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { app } from '../app.svelte'

/** What a step back looks at, in the order the layers were put on screen. */
export interface BackState {
  sheet: unknown | null
  closeSheet(): void
  exporter: { what: unknown | null; close(): void }
  updater: { shown: boolean; close(): void }
  importing: boolean
  drawer: boolean
  inDetail: boolean
  showDetail(on: boolean): void
  selected: unknown | null
  screen: string
  go(screen: 'natal'): void
}

/** One step back. False when there is nothing left to close, so the caller may leave the app. */
export function handleBackWith(state: BackState): boolean {
  if (state.sheet) {
    state.closeSheet()
    return true
  }
  if (state.exporter.what) {
    state.exporter.close()
    return true
  }
  if (state.updater.shown) {
    state.updater.close()
    return true
  }
  if (state.importing) {
    state.importing = false
    return true
  }
  if (state.drawer) {
    state.drawer = false
    return true
  }
  if (state.inDetail) {
    state.showDetail(false)
    return true
  }
  if (state.selected) {
    state.selected = null
    return true
  }
  if (state.screen !== 'natal') {
    state.go('natal')
    return true
  }
  return false
}

/** One step back from the app as it is now. */
export function handleBack(): boolean {
  return handleBackWith(app)
}

/** Registers the hardware back button on the phone; a browser has none. */
export async function listenBack(): Promise<() => void> {
  if (!Capacitor.isNativePlatform()) return () => {}
  const listener = await App.addListener('backButton', () => {
    if (!handleBack()) void App.exitApp()
  })
  return () => void listener.remove()
}
