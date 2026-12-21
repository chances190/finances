import { MediaQuery } from 'svelte/reactivity'

export type ThemePreference = 'system' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'
export type Seed = 'teal' | 'blue' | 'moss' | 'clay' | 'plum' | 'graphite'

export interface SeedOption {
  value: Seed
  label: string
  hex: string
}

export const SEEDS: SeedOption[] = [
  { value: 'teal', label: 'Mineral Teal', hex: '#3f6c68' },
  { value: 'blue', label: 'Ink Blue', hex: '#3e5f87' },
  { value: 'moss', label: 'Moss', hex: '#4f6b45' },
  { value: 'clay', label: 'Clay', hex: '#8a5a3c' },
  { value: 'plum', label: 'Plum', hex: '#6b567f' },
  { value: 'graphite', label: 'Graphite', hex: '#4c5b58' },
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
  seed: 'teal',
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
  root.style.setProperty('--m3v-source', seedHex.get(saved.seed) ?? '#3f6c68')
  root.dataset.seed = saved.seed

  const background =
    getComputedStyle(document.body).backgroundColor || (resolved === 'dark' ? '#0f1311' : '#f7f8f6')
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
