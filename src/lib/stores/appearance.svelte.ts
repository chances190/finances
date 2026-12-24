import { MediaQuery } from 'svelte/reactivity'
import {
  type ResolvedTheme,
  SEEDS,
  type Seed,
  THEME_PREFERENCES,
  type ThemePreference,
} from '@/lib/theme'

interface AppearanceState {
  theme: ThemePreference
  seed: Seed
}

const STORAGE_KEY = 'finances-theme'

const themes: readonly ThemePreference[] = THEME_PREFERENCES
const seedOptions = SEEDS.map((option) => option.value)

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
  root.dataset.seed = saved.seed

  const background =
    getComputedStyle(document.body).backgroundColor || (resolved === 'dark' ? '#0a0f0f' : '#f6faf9')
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
