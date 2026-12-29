import {
  createCategory,
  mergeCategories,
  normalizeCategoryData,
  removeCategory,
  renameCategory,
  setCategoryColor,
  setCategoryIcon,
  useCategoryAgain,
} from './categories'
import type { AuditEntry, Budget, FinanceData } from './entities'
import type { Movement } from './ledger'

export interface FinanceState {
  movements: Movement[]
  budgets: Budget[]
  categories: FinanceData['categories']
  auditLog: AuditEntry[]
  redoStack: AuditEntry[]
  loaded: boolean
}

export type FinanceAction =
  | { type: 'LOAD'; payload: FinanceData }
  | { type: 'ADD_MOVEMENTS'; payload: Movement[] }
  | { type: 'UPDATE_MOVEMENT'; payload: Movement }
  | { type: 'UPDATE_MOVEMENTS'; payload: Movement[] }
  | { type: 'DELETE_MOVEMENT'; payload: string }
  | { type: 'DELETE_MOVEMENTS'; payload: string[] }
  | { type: 'UPSERT_BUDGET'; payload: Budget }
  | { type: 'DELETE_BUDGET'; payload: string }
  | { type: 'CREATE_CATEGORY'; payload: { name: string; icon?: string; color?: string } }
  | { type: 'REMOVE_CATEGORY'; payload: string }
  | { type: 'USE_CATEGORY_AGAIN'; payload: string }
  | { type: 'SET_CATEGORY_ICON'; payload: { name: string; icon: string } }
  | { type: 'SET_CATEGORY_COLOR'; payload: { name: string; color: string } }
  | { type: 'RENAME_CATEGORY'; payload: { from: string; to: string } }
  | { type: 'MERGE_CATEGORY'; payload: { from: string; to: string } }
  | { type: 'BATCH'; payload: { actions: FinanceAction[]; description?: string } }
  | { type: 'IMPORT'; payload: FinanceData }
  | { type: 'APPLY_REMOTE'; payload: FinanceData }
  | { type: 'UNDO'; payload: string }
  | { type: 'REDO' }
  | { type: 'CLEAR_AUDIT' }

function snapshot(state: FinanceState): FinanceData {
  return {
    movements: state.movements,
    budgets: state.budgets,
    categories: state.categories,
  }
}

function describeAction(action: FinanceAction): string {
  switch (action.type) {
    case 'ADD_MOVEMENTS':
      return `Added ${action.payload.length} transaction${action.payload.length !== 1 ? 's' : ''}`
    case 'UPDATE_MOVEMENT':
      return `Updated transaction "${action.payload.description}"`
    case 'UPDATE_MOVEMENTS':
      return `Updated ${action.payload.length} transaction${action.payload.length !== 1 ? 's' : ''}`
    case 'DELETE_MOVEMENT':
      return 'Deleted transaction'
    case 'DELETE_MOVEMENTS':
      return `Deleted ${action.payload.length} transaction${action.payload.length !== 1 ? 's' : ''}`
    case 'UPSERT_BUDGET':
      return `Saved budget for ${action.payload.referenceMonth}`
    case 'DELETE_BUDGET':
      return `Deleted budget for ${action.payload}`
    case 'CREATE_CATEGORY':
      return `Created category "${action.payload.name}"`
    case 'REMOVE_CATEGORY':
      return `Removed category "${action.payload}"`
    case 'USE_CATEGORY_AGAIN':
      return `Used category "${action.payload}" again`
    case 'SET_CATEGORY_ICON':
      return `Changed the icon for "${action.payload.name}"`
    case 'SET_CATEGORY_COLOR':
      return `Changed the color for "${action.payload.name}"`
    case 'RENAME_CATEGORY':
      return `Renamed category "${action.payload.from}" to "${action.payload.to}"`
    case 'MERGE_CATEGORY':
      return `Merged category "${action.payload.from}" into "${action.payload.to}"`
    case 'BATCH':
      return action.payload.description ?? describeBatch(action.payload.actions)
    case 'IMPORT':
      return `Imported ${action.payload.movements.length} transaction${action.payload.movements.length !== 1 ? 's' : ''}`
    case 'UNDO':
      return 'Undo'
    case 'REDO':
      return 'Redo'
    default:
      return 'Unknown action'
  }
}

function describeBatch(actions: FinanceAction[]): string {
  if (actions.length === 1) return describeAction(actions[0])
  return `Changed ${actions.length} ledger entries`
}

function appendMovements(state: FinanceState, movements: Movement[]): Movement[] {
  const existing = new Set(state.movements.map((movement) => movement.id))
  return [...state.movements, ...movements.filter((movement) => !existing.has(movement.id))]
}

function normalizeState(state: FinanceState): FinanceState {
  const data = normalizeCategoryData(state)
  return { ...state, ...data }
}

function mutate(state: FinanceState, action: FinanceAction): FinanceState {
  switch (action.type) {
    case 'ADD_MOVEMENTS':
      return { ...state, movements: appendMovements(state, action.payload) }

    case 'UPDATE_MOVEMENT':
      return {
        ...state,
        movements: state.movements.map((movement) =>
          movement.id === action.payload.id ? action.payload : movement,
        ),
      }

    case 'UPDATE_MOVEMENTS': {
      const updates = new Map(action.payload.map((movement) => [movement.id, movement]))
      return {
        ...state,
        movements: state.movements.map((movement) => updates.get(movement.id) ?? movement),
      }
    }

    case 'DELETE_MOVEMENT':
      return {
        ...state,
        movements: state.movements.filter((movement) => movement.id !== action.payload),
      }

    case 'DELETE_MOVEMENTS': {
      const deleted = new Set(action.payload)
      return {
        ...state,
        movements: state.movements.filter((movement) => !deleted.has(movement.id)),
      }
    }

    case 'UPSERT_BUDGET': {
      const budget = action.payload
      const index = state.budgets.findIndex(
        (candidate) => candidate.referenceMonth === budget.referenceMonth,
      )
      if (index >= 0) {
        const nextBudgets = [...state.budgets]
        nextBudgets[index] = budget
        return { ...state, budgets: nextBudgets }
      }
      return { ...state, budgets: [...state.budgets, budget] }
    }

    case 'DELETE_BUDGET':
      return {
        ...state,
        budgets: state.budgets.filter((budget) => budget.referenceMonth !== action.payload),
      }

    case 'CREATE_CATEGORY':
      return {
        ...state,
        ...createCategory(state, action.payload.name, action.payload.icon, action.payload.color),
      }

    case 'REMOVE_CATEGORY':
      return { ...state, ...removeCategory(state, action.payload) }

    case 'USE_CATEGORY_AGAIN':
      return { ...state, ...useCategoryAgain(state, action.payload) }

    case 'SET_CATEGORY_ICON':
      return { ...state, ...setCategoryIcon(state, action.payload.name, action.payload.icon) }

    case 'SET_CATEGORY_COLOR':
      return { ...state, ...setCategoryColor(state, action.payload.name, action.payload.color) }

    case 'RENAME_CATEGORY':
      return {
        ...state,
        ...renameCategory(state, action.payload.from, action.payload.to),
      }

    case 'MERGE_CATEGORY':
      return {
        ...state,
        ...mergeCategories(state, action.payload.from, action.payload.to),
      }

    case 'IMPORT':
      return {
        ...state,
        movements: action.payload.movements,
        budgets: action.payload.budgets,
        categories: action.payload.categories,
      }

    default:
      return state
  }
}

const MUTATION_TYPES = new Set<FinanceAction['type']>([
  'ADD_MOVEMENTS',
  'UPDATE_MOVEMENT',
  'UPDATE_MOVEMENTS',
  'DELETE_MOVEMENT',
  'DELETE_MOVEMENTS',
  'UPSERT_BUDGET',
  'DELETE_BUDGET',
  'CREATE_CATEGORY',
  'REMOVE_CATEGORY',
  'USE_CATEGORY_AGAIN',
  'SET_CATEGORY_ICON',
  'SET_CATEGORY_COLOR',
  'RENAME_CATEGORY',
  'MERGE_CATEGORY',
  'IMPORT',
])

export function reduceFinance(state: FinanceState, action: FinanceAction): FinanceState {
  switch (action.type) {
    case 'LOAD':
      return normalizeState({
        ...state,
        movements: action.payload.movements,
        budgets: action.payload.budgets,
        categories: action.payload.categories,
        loaded: true,
      })

    case 'UNDO': {
      const entry = state.auditLog.find((candidate) => candidate.id === action.payload)
      if (!entry) return state
      return {
        ...state,
        movements: entry.snapshot.movements,
        budgets: entry.snapshot.budgets,
        categories: entry.snapshot.categories,
        auditLog: state.auditLog.filter((candidate) => candidate.id !== action.payload),
        redoStack: [{ ...entry, forwardSnapshot: snapshot(state) }, ...state.redoStack],
      }
    }

    case 'REDO': {
      const [redoEntry, ...rest] = state.redoStack
      if (!redoEntry?.forwardSnapshot) return state
      return {
        ...state,
        movements: redoEntry.forwardSnapshot.movements,
        budgets: redoEntry.forwardSnapshot.budgets,
        categories: redoEntry.forwardSnapshot.categories,
        auditLog: [
          { ...redoEntry, snapshot: snapshot(state), forwardSnapshot: undefined },
          ...state.auditLog,
        ],
        redoStack: rest,
      }
    }

    case 'APPLY_REMOTE':
      return normalizeState({
        ...state,
        movements: action.payload.movements,
        budgets: action.payload.budgets,
        categories: action.payload.categories,
      })

    case 'CLEAR_AUDIT':
      return { ...state, auditLog: [], redoStack: [] }

    case 'BATCH': {
      const actions = action.payload.actions
      if (actions.length === 0) return state
      let mutated = state
      for (const nested of actions) {
        if (!MUTATION_TYPES.has(nested.type)) continue
        mutated = mutate(mutated, nested)
      }
      if (mutated === state) return state
      const before = snapshot(state)
      return {
        ...normalizeState(mutated),
        auditLog: [
          {
            id: crypto.randomUUID(),
            timestamp: Date.now(),
            description: describeAction(action),
            snapshot: before,
            actionType: 'BATCH',
          },
          ...state.auditLog,
        ].slice(0, 200),
      }
    }

    default: {
      if (!MUTATION_TYPES.has(action.type)) return state
      const before = snapshot(state)
      const next = normalizeState(mutate(state, action))
      return {
        ...next,
        auditLog: [
          {
            id: crypto.randomUUID(),
            timestamp: Date.now(),
            description: describeAction(action),
            snapshot: before,
            actionType: action.type,
          },
          ...state.auditLog,
        ].slice(0, 200),
      }
    }
  }
}
