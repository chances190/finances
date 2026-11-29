import { describe, expect, test } from 'bun:test'
import type { Budget, Category } from '@/domain/entities'
import { emptyBudget, formFromBudget, toBudget } from './budget-form'

const budget: Budget = {
  referenceMonth: '2026-11',
  plannedIncome: 1000,
  plannedMealVoucher: 200,
  investmentRate: 0.1,
  categoryLimits: { Food: 500, Archived: 100, Transport: 0 },
}

const categories: Category[] = [
  { name: 'Food', icon: 'food', removed: false },
  { name: 'Transport', removed: false },
  { name: 'Archived', icon: 'gift', removed: true },
]

describe('budget form', () => {
  test('shows active categories plus removed categories that still have a limit', () => {
    const form = formFromBudget(budget, categories)

    expect(form.categoryLimits).toEqual({
      Food: '500,00',
      Transport: '',
      Archived: '100,00',
    })
  })

  test('writes only positive limits', () => {
    const form = formFromBudget(budget, categories)
    form.categoryLimits.Transport = '0'
    form.categoryLimits.Archived = ''

    expect(toBudget(form).categoryLimits).toEqual({ Food: 500 })
  })

  test('new months show active categories only', () => {
    const form = emptyBudget('2026-12', categories)

    expect(form.categoryLimits).toEqual({ Food: '', Transport: '' })
  })
})
