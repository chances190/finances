import { MediaQuery } from 'svelte/reactivity'

export type ThemePreference = 'system' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'
export type Seed = 'purple' | 'blue' | 'teal' | 'green' | 'yellow' | 'orange' | 'red' | 'pink'

export interface SeedOption {
  value: Seed
  label: string
  hex: string
}

export const SEEDS: SeedOption[] = [
  { value: 'purple', label: 'Purple', hex: '#6750a4' },
  { value: 'blue', label: 'Blue', hex: '#1a73e8' },
  { value: 'teal', label: 'Teal', hex: '#006a6a' },
  { value: 'green', label: 'Green', hex: '#2e6c2e' },
  { value: 'yellow', label: 'Yellow', hex: '#8b6c00' },
  { value: 'orange', label: 'Orange', hex: '#8f4c00' },
  { value: 'red', label: 'Red', hex: '#b3261e' },
  { value: 'pink', label: 'Pink', hex: '#984061' },
]

interface AppearanceState {
  theme: ThemePreference
  seed: Seed
}

const STORAGE_KEY = 'finances-theme'

const themes: ThemePreference[] = ['system', 'light', 'dark']
const seedOptions = SEEDS.map((option) => option.value)
const seedHex = new Map(SEEDS.map((option) => [option.value, option.hex]))

const defaults: AppearanceState = {
  theme: 'system',
  seed: 'purple',
}

function read(): AppearanceState {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '')
    if (!raw || typeof raw !== 'object') return { ...defaults }
    return {
      theme: themes.includes(raw.theme) ? raw.theme : defaults.theme,
      seed: seedOptions.includes(raw.seed) ? raw.seed : defaults.seed,
    }
  } catch {
    return { ...defaults }
  }
}

let saved = $state<AppearanceState>(read())
const systemDark = new MediaQuery('(prefers-color-scheme: dark)')
const resolved: ResolvedTheme = $derived(
  saved.theme === 'system' ? (systemDark.current ? 'dark' : 'light') : saved.theme,
)

function write() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved))
  } catch {}
}

function apply() {
  const root = document.documentElement
  root.classList.toggle('dark', resolved === 'dark')
  root.style.colorScheme = resolved
  root.style.setProperty('--m3v-source', seedHex.get(saved.seed) ?? '#6750a4')
  root.dataset.seed = saved.seed

  const background =
    getComputedStyle(document.body).backgroundColor || (resolved === 'dark' ? '#1c1b1f' : '#fef7ff')
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', background)
  document
    .querySelector<HTMLLinkElement>('link[rel="icon"]')
    ?.setAttribute('href', resolved === 'dark' ? '/icon-dark.svg' : '/icon.svg')
}

let started = false

export function initAppearance(): () => void {
  if (started) return () => {}
  started = true
  const dispose = $effect.root(() => {
    $effect(() => {
      apply()
    })
  })
  return () => {
    dispose()
    started = false
  }
}

function setTheme(theme: ThemePreference) {
  saved.theme = theme
  write()
}

function setSeed(seed: Seed) {
  saved.seed = seed
  write()
}

export const appearance = {
  get theme() {
    return saved.theme
  },
  get seed() {
    return saved.seed
  },
  get resolved() {
    return resolved
  },
  setTheme,
  setSeed,
}
