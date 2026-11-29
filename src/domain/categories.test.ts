import { describe, expect, test } from 'bun:test'
import {
  activeCategoryNames,
  categoryUsage,
  findCategory,
  visibleCategoryNames,
} from './categories'
import type { Budget, Category } from './entities'
import { buildPurchase, type Movement } from './ledger'

function budget(referenceMonth: string, categoryLimits: Record<string, number>): Budget {
  return {
    referenceMonth,
    plannedIncome: 0,
    plannedMealVoucher: 0,
    investmentRate: 0,
    categoryLimits,
  }
}

function movement(id: string, category: string): Movement {
  const result = buildPurchase({
    id,
    date: '2026-11-01',
    description: 'x',
    amount: 10,
    category,
    account: 'checking',
  })
  if (!result.ok) throw new Error(result.reason)
  return result.value[0]
}

const categories: Category[] = [
  { name: 'Food', icon: 'food', removed: false },
  { name: 'Travel', icon: 'travel', removed: true },
  { name: 'Income', removed: false },
]

describe('category registry', () => {
  test('lists active categories alphabetically', () => {
    expect(activeCategoryNames(categories)).toEqual(['Food', 'Income'])
  })

  test('lists active and removed categories for filters', () => {
    expect(visibleCategoryNames(categories)).toEqual(['Food', 'Income', 'Travel'])
  })

  test('finds categories case-insensitively', () => {
    expect(findCategory(categories, 'food')?.name).toBe('Food')
  })

  test('counts posting references and budget months', () => {
    const data = {
      movements: [movement('p1', 'Food'), movement('p2', 'Food')],
      budgets: [budget('2026-11', { Food: 100 }), budget('2026-12', { Food: 0 })],
      categories,
    }

    expect(categoryUsage(data, 'food')).toEqual({ entries: 2, budgets: 1 })
  })
})
