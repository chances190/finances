export const CATEGORY_HUES = [20, 50, 80, 110, 140, 170, 200, 230, 260, 290, 320, 350] as const

export const CATEGORY_HUE_LABELS: Record<(typeof CATEGORY_HUES)[number], string> = {
  20: 'Coral',
  50: 'Amber',
  80: 'Ochre',
  110: 'Lime',
  140: 'Green',
  170: 'Mint',
  200: 'Cyan',
  230: 'Blue',
  260: 'Indigo',
  290: 'Violet',
  320: 'Magenta',
  350: 'Rose',
}

export function categoryHueColor(hue: number): string {
  return `oklch(var(--category-l) var(--category-c) ${hue})`
}

function hueFromHex(hex: string): number {
  const value = hex.slice(1)
  const red = Number.parseInt(value.slice(0, 2), 16) / 255
  const green = Number.parseInt(value.slice(2, 4), 16) / 255
  const blue = Number.parseInt(value.slice(4, 6), 16) / 255
  const max = Math.max(red, green, blue)
  const min = Math.min(red, green, blue)
  const delta = max - min
  if (delta === 0) return CATEGORY_HUES[0]
  let hue = 0
  if (max === red) hue = ((green - blue) / delta) % 6
  else if (max === green) hue = (blue - red) / delta + 2
  else hue = (red - green) / delta + 4
  return (((hue * 60) % 360) + 360) % 360
}

const DEFAULT_HUES: Record<string, number> = {
  food: 50,
  restaurant: 50,
  dining: 50,
  coffee: 50,
  salary: 140,
  income: 140,
  transport: 230,
  transit: 230,
  fuel: 230,
  travel: 230,
  home: 290,
  rent: 290,
  health: 20,
  fitness: 20,
}

export function resolveCategoryHue(category: string, stored?: string): number {
  if (stored) {
    if (/^\d+(\.\d+)?$/.test(stored)) return Number(stored) % 360
    if (/^#[0-9a-f]{6}$/i.test(stored)) return hueFromHex(stored)
  }
  const key = category.trim().toLowerCase()
  const named = DEFAULT_HUES[key]
  if (named !== undefined) return named
  let hash = 0
  for (let index = 0; index < key.length; index++) {
    hash = (hash * 31 + key.charCodeAt(index)) | 0
  }
  return CATEGORY_HUES[(hash >>> 0) % CATEGORY_HUES.length]
}

export function resolveCategoryColor(category: string, stored?: string): string {
  return categoryHueColor(resolveCategoryHue(category, stored))
}
