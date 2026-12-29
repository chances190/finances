import { describe, expect, test } from 'bun:test'
import { findCategory } from './categories'
import type { Budget, FinanceData } from './entities'
import type { FinanceState } from './finance-state'
import { reduceFinance } from './finance-state'
import { buildPurchase, type Movement } from './ledger'

function purchase(id: string, category: string): Movement {
  const result = buildPurchase({
    id,
    date: '2026-11-01',
    description: 'Purchase',
    amount: 10,
    category,
    account: 'checking',
  })
  if (!result.ok) throw new Error(result.reason)
  return result.value[0]
}

function budget(referenceMonth: string, categoryLimits: Record<string, number>): Budget {
  return {
    referenceMonth,
    plannedIncome: 0,
    plannedMealVoucher: 0,
    investmentRate: 0,
    categoryLimits,
  }
}

function state(data: FinanceData): FinanceState {
  return { ...data, auditLog: [], redoStack: [], loaded: true }
}

function categoryNames(value: FinanceData): string[] {
  return value.categories.map((category) => category.name).sort()
}

describe('category state transitions', () => {
  test('removing an unreferenced category prunes it and undo restores it', () => {
    const initial = state({
      movements: [],
      budgets: [],
      categories: [{ name: 'Travel', icon: 'travel', removed: false }],
    })

    const removed = reduceFinance(initial, { type: 'REMOVE_CATEGORY', payload: 'Travel' })
    expect(categoryNames(removed)).toEqual(['Income', 'Other'])

    const undoId = removed.auditLog[0]?.id
    if (!undoId) throw new Error('missing undo entry')
    const undone = reduceFinance(removed, { type: 'UNDO', payload: undoId })
    expect(findCategory(undone.categories, 'Travel')).toMatchObject({
      name: 'Travel',
      icon: 'travel',
      removed: false,
    })
  })

  test('a removed category with history stays until its last reference is deleted', () => {
    const initial = state({
      movements: [purchase('p1', 'Food')],
      budgets: [],
      categories: [{ name: 'Food', icon: 'food', removed: false }],
    })

    const removed = reduceFinance(initial, { type: 'REMOVE_CATEGORY', payload: 'Food' })
    expect(findCategory(removed.categories, 'Food')?.removed).toBe(true)

    const deleted = reduceFinance(removed, { type: 'DELETE_MOVEMENT', payload: 'p1' })
    expect(findCategory(deleted.categories, 'Food')).toBeUndefined()

    const undoId = deleted.auditLog[0]?.id
    if (!undoId) throw new Error('missing undo entry')
    const undone = reduceFinance(deleted, { type: 'UNDO', payload: undoId })
    expect(findCategory(undone.categories, 'Food')?.removed).toBe(true)
    expect(undone.movements).toHaveLength(1)
  })

  test('creating a removed category revives it with canonical spelling', () => {
    const initial = state({
      movements: [purchase('p1', 'Gym')],
      budgets: [],
      categories: [{ name: 'Gym', icon: 'fitness', removed: true }],
    })

    const created = reduceFinance(initial, {
      type: 'CREATE_CATEGORY',
      payload: { name: 'gym', icon: 'wallet' },
    })

    expect(created.categories.filter((category) => category.name === 'Gym')).toHaveLength(1)
    expect(findCategory(created.categories, 'Gym')).toMatchObject({
      name: 'Gym',
      icon: 'wallet',
      removed: false,
    })
  })

  test('renaming into an existing category merges and revives the target', () => {
    const initial = state({
      movements: [purchase('p1', 'Food'), purchase('p2', 'Groceries')],
      budgets: [budget('2026-11', { Food: 100, Groceries: 200 })],
      categories: [
        { name: 'Food', icon: 'food', removed: false },
        { name: 'Groceries', icon: 'tag', removed: true },
      ],
    })

    const merged = reduceFinance(initial, {
      type: 'RENAME_CATEGORY',
      payload: { from: 'Food', to: 'groceries' },
    })

    expect(findCategory(merged.categories, 'Food')).toBeUndefined()
    expect(findCategory(merged.categories, 'Groceries')?.removed).toBe(false)
    expect(merged.movements.every((movement) => categoryOf(movement) === 'Groceries')).toBe(true)
    expect(merged.budgets[0].categoryLimits).toEqual({ Groceries: 300 })

    const undoId = merged.auditLog[0]?.id
    if (!undoId) throw new Error('missing undo entry')
    const undone = reduceFinance(merged, { type: 'UNDO', payload: undoId })
    expect(undone.budgets[0].categoryLimits).toEqual({ Food: 100, Groceries: 200 })
    expect(findCategory(undone.categories, 'Groceries')?.removed).toBe(true)
  })

  test('merging sums positive limits and rewrites all references', () => {
    const initial = state({
      movements: [purchase('p1', 'Dining')],
      budgets: [
        budget('2026-11', { Dining: 120, Food: 0, Restaurant: 80 }),
        budget('2026-12', { Dining: 200 }),
      ],
      categories: [
        { name: 'Dining', icon: 'food', removed: false },
        { name: 'Restaurant', icon: 'tag', removed: false },
      ],
    })

    const merged = reduceFinance(initial, {
      type: 'MERGE_CATEGORY',
      payload: { from: 'Dining', to: 'Restaurant' },
    })

    expect(categoryOf(merged.movements[0])).toBe('Restaurant')
    expect(merged.budgets[0].categoryLimits).toEqual({ Restaurant: 200 })
    expect(merged.budgets[1].categoryLimits).toEqual({ Restaurant: 200 })
  })

  test('only positive budget limits keep a removed category alive', () => {
    const zero = state({
      movements: [],
      budgets: [budget('2026-11', { Travel: 0 })],
      categories: [{ name: 'Travel', removed: false }],
    })
    const removedZero = reduceFinance(zero, { type: 'REMOVE_CATEGORY', payload: 'Travel' })
    expect(findCategory(removedZero.categories, 'Travel')).toBeUndefined()

    const positive = state({
      movements: [],
      budgets: [budget('2026-11', { Travel: 100 })],
      categories: [{ name: 'Travel', removed: false }],
    })
    const removedPositive = reduceFinance(positive, { type: 'REMOVE_CATEGORY', payload: 'Travel' })
    expect(findCategory(removedPositive.categories, 'Travel')?.removed).toBe(true)

    const deleted = reduceFinance(removedPositive, {
      type: 'DELETE_BUDGET',
      payload: '2026-11',
    })
    expect(findCategory(deleted.categories, 'Travel')).toBeUndefined()
  })

  test('reserved categories cannot be removed or merged away', () => {
    const initial = state({
      movements: [],
      budgets: [],
      categories: [],
    })

    const removed = reduceFinance(initial, { type: 'REMOVE_CATEGORY', payload: 'Income' })
    expect(findCategory(removed.categories, 'Income')?.removed).toBe(false)

    const merged = reduceFinance(initial, {
      type: 'MERGE_CATEGORY',
      payload: { from: 'Other', to: 'Income' },
    })
    expect(findCategory(merged.categories, 'Other')).toBeDefined()
  })

  test('updating several movements is one undoable step', () => {
    const first = purchase('p1', 'Food')
    const second = purchase('p2', 'Food')
    const initial = state({
      movements: [first, second],
      budgets: [],
      categories: [{ name: 'Food', removed: false }],
    })
    const updated = reduceFinance(initial, {
      type: 'UPDATE_MOVEMENTS',
      payload: [
        { ...first, description: 'Lunch' },
        { ...second, description: 'Dinner' },
      ],
    })
    expect(updated.movements.map((movement) => movement.description)).toEqual(['Lunch', 'Dinner'])
    const undoId = updated.auditLog[0]?.id
    if (!undoId) throw new Error('missing undo entry')
    const undone = reduceFinance(updated, { type: 'UNDO', payload: undoId })
    expect(undone.movements.map((movement) => movement.description)).toEqual([
      'Purchase',
      'Purchase',
    ])
  })

  test('a batch action applies sequentially as one undoable step', () => {
    const first = purchase('p1', 'Food')
    const second = purchase('p2', 'Food')
    const initial = state({
      movements: [first],
      budgets: [],
      categories: [{ name: 'Food', removed: false }],
    })
    const batched = reduceFinance(initial, {
      type: 'BATCH',
      payload: {
        description: 'Updated transaction',
        actions: [
          { type: 'UPDATE_MOVEMENT', payload: { ...first, description: 'Lunch' } },
          { type: 'ADD_MOVEMENTS', payload: [second] },
          { type: 'DELETE_MOVEMENT', payload: 'p2' },
        ],
      },
    })
    expect(batched.auditLog).toHaveLength(1)
    expect(batched.auditLog[0]?.description).toBe('Updated transaction')
    expect(batched.movements).toHaveLength(1)
    expect(batched.movements[0]?.description).toBe('Lunch')

    const undoId = batched.auditLog[0]?.id
    if (!undoId) throw new Error('missing undo entry')
    const undone = reduceFinance(batched, { type: 'UNDO', payload: undoId })
    expect(undone.movements).toEqual(initial.movements)
    expect(undone.auditLog).toHaveLength(0)
  })
})

function categoryOf(movement: Movement): string | undefined {
  return movement.postings.find((posting) => posting.category)?.category
}
