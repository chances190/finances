export const THEME_PREFERENCES = ['system', 'light', 'dark'] as const
export type ThemePreference = (typeof THEME_PREFERENCES)[number]
export type ResolvedTheme = 'light' | 'dark'

export const SEEDS = [
  { value: 'teal', label: 'Mineral Teal', hex: '#3f6c68' },
  { value: 'blue', label: 'Ink Blue', hex: '#3e5f87' },
  { value: 'moss', label: 'Moss', hex: '#4f6b45' },
  { value: 'clay', label: 'Clay', hex: '#8a5a3c' },
  { value: 'plum', label: 'Plum', hex: '#6b567f' },
  { value: 'graphite', label: 'Graphite', hex: '#4c5b58' },
] as const

export type Seed = (typeof SEEDS)[number]['value']

export const PAYMENT_COLORS = {
  '--pay-debit': { light: '#3f6494', dark: '#a9c6ec' },
  '--pay-credit': { light: '#6b528e', dark: '#c9b6e7' },
  '--pay-voucher': { light: '#a94b44', dark: '#f0aaa3' },
  '--pay-cash': { light: '#3f6c68', dark: '#8bc9c0' },
  '--pay-salary': { light: '#4f6b45', dark: '#a9cc9b' },
  '--pay-transfer': { light: '#2c7b53', dark: '#86cfa3' },
  '--pay-other': { light: '#5d6a66', dark: '#a7b4af' },
} as const

export const PAYMENT_CSS_VARS = {
  'Debit/PIX': '--pay-debit',
  Credit: '--pay-credit',
  Voucher: '--pay-voucher',
  Cash: '--pay-cash',
  Salary: '--pay-salary',
  Transfer: '--pay-transfer',
  'Someone else': '--pay-other',
} as const
