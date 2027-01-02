import { DEFAULT_CARD_CYCLE_DAY } from '@/domain/ledger'

interface LedgerSettingsState {
  cardCycleDay: number
}

const STORAGE_KEY = 'finances-ledger-settings'

const defaults: LedgerSettingsState = {
  cardCycleDay: DEFAULT_CARD_CYCLE_DAY,
}

function validDay(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 31
    ? value
    : defaults.cardCycleDay
}

function read(): LedgerSettingsState {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '')
    if (!raw || typeof raw !== 'object') return { ...defaults }
    return { cardCycleDay: validDay(raw.cardCycleDay) }
  } catch {
    return { ...defaults }
  }
}

let saved = $state<LedgerSettingsState>(read())

function write() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved))
  } catch {}
}

export const ledgerSettings = {
  get cardCycleDay() {
    return saved.cardCycleDay
  },
  setCardCycleDay(day: number) {
    saved.cardCycleDay = validDay(day)
    write()
  },
}
