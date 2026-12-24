import { setWindowTheme } from './api'

type Name = 'light' | 'dark'

const system = matchMedia('(prefers-color-scheme: dark)')

function remembered(): Name | null {
  try {
    const t = localStorage.getItem('theme')
    return t === 'light' || t === 'dark' ? t : null
  } catch {
    return null
  }
}

/** Follows Windows until the user picks the other one; picking the same as Windows follows again. */
class Theme {
  #system = $state<Name>(system.matches ? 'dark' : 'light')
  #chosen = $state<Name | null>(remembered())
  current = $derived<Name>(this.#chosen ?? this.#system)

  constructor() {
    system.addEventListener('change', (e) => {
      this.#system = e.matches ? 'dark' : 'light'
      this.#apply()
    })
    this.#apply()
  }

  flip() {
    const next = this.current === 'dark' ? 'light' : 'dark'
    this.#chosen = next === this.#system ? null : next
    try {
      if (this.#chosen) localStorage.setItem('theme', this.#chosen)
      else localStorage.removeItem('theme')
    } catch {
      // Without storage the choice lasts until the window closes.
    }
    this.#apply()
  }

  #apply() {
    document.documentElement.dataset.theme = this.current
    setWindowTheme(this.#chosen)
  }
}

export const theme = new Theme()
