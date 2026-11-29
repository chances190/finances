import { loadData, saveData } from '@/data/repository'
import { type FinanceAction, type FinanceState, reduceFinance } from '@/domain/finance-state'

export type { FinanceAction, FinanceState } from '@/domain/finance-state'

let state = $state.raw<FinanceState>({
  movements: [],
  budgets: [],
  categories: [],
  auditLog: [],
  redoStack: [],
  loaded: false,
})

let saveHandle: number | null = null
function persist() {
  if (!state.loaded) return
  saveData({
    movements: state.movements,
    budgets: state.budgets,
    categories: state.categories,
  })
}

function scheduleSave() {
  if (saveHandle !== null) {
    if (typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(saveHandle)
    else window.clearTimeout(saveHandle)
  }
  saveHandle =
    typeof window.requestIdleCallback === 'function'
      ? window.requestIdleCallback(() => {
          saveHandle = null
          persist()
        })
      : window.setTimeout(() => {
          saveHandle = null
          persist()
        }, 0)
}

function dispatch(action: FinanceAction) {
  const next = reduceFinance(state, action)
  if (next === state) return
  const dataChanged =
    next.movements !== state.movements ||
    next.budgets !== state.budgets ||
    next.categories !== state.categories
  state = next
  if (dataChanged && next.loaded && action.type !== 'LOAD') scheduleSave()
}

export const finance = {
  get state() {
    return state
  },
  dispatch,
  dispatchUndoable(action: FinanceAction): string | null {
    const before = state.auditLog[0]?.id
    dispatch(action)
    const latest = state.auditLog[0]
    return latest && latest.id !== before ? latest.id : null
  },
  dispatchBatch(actions: FinanceAction[]): string | null {
    const before = new Set(state.auditLog.map((entry) => entry.id))
    for (const action of actions) dispatch(action)
    return state.auditLog.filter((entry) => !before.has(entry.id)).at(-1)?.id ?? null
  },
}

export function loadFinance() {
  const saved = loadData()
  state = reduceFinance(state, {
    type: 'LOAD',
    payload: saved ?? { movements: [], budgets: [], categories: [] },
  })
}

export function flushFinance() {
  persist()
}
