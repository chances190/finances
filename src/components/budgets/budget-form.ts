import { activeSpendingCategoryNames, isReservedCategory } from '@/domain/categories'
import { DEFAULT_INVESTMENT_RATE } from '@/domain/constants'
import type { Budget, Category } from '@/domain/entities'
import { addMonths } from '@/domain/ledger'
import { formatPlainCurrency, parseCurrency } from '@/lib/currency'

export interface BudgetFormData {
  referenceMonth: string
  plannedIncome: string
  plannedMealVoucher: string
  investmentRate: string
  categoryLimits: Record<string, string>
}

export function formatPercent(rate: number): string {
  return String(Math.round(rate * 1000) / 10)
}

export function parsePercent(value: string): number {
  return Math.min(100, Math.max(0, parseCurrency(value))) / 100
}

export function emptyBudget(refMonth: string, categories: Category[]): BudgetFormData {
  const categoryLimits: Record<string, string> = {}
  for (const name of activeSpendingCategoryNames(categories)) categoryLimits[name] = ''
  return {
    referenceMonth: refMonth,
    plannedIncome: '',
    plannedMealVoucher: '',
    investmentRate: formatPercent(DEFAULT_INVESTMENT_RATE),
    categoryLimits,
  }
}

export function toBudget(data: BudgetFormData): Budget {
  const limits: Record<string, number> = {}
  for (const [category, value] of Object.entries(data.categoryLimits)) {
    const limit = parseCurrency(value)
    if (limit > 0) limits[category] = limit
  }
  return {
    referenceMonth: data.referenceMonth,
    plannedIncome: parseCurrency(data.plannedIncome),
    plannedMealVoucher: parseCurrency(data.plannedMealVoucher),
    investmentRate: parsePercent(data.investmentRate),
    categoryLimits: limits,
  }
}

export function formFromBudget(budget: Budget, categories: Category[]): BudgetFormData {
  const limits: Record<string, string> = {}
  for (const name of activeSpendingCategoryNames(categories)) limits[name] = ''
  for (const [category, value] of Object.entries(budget.categoryLimits)) {
    if (value > 0 && !isReservedCategory(category)) limits[category] = formatPlainCurrency(value)
  }
  return {
    referenceMonth: budget.referenceMonth,
    plannedIncome: formatPlainCurrency(budget.plannedIncome),
    plannedMealVoucher: formatPlainCurrency(budget.plannedMealVoucher),
    investmentRate: formatPercent(budget.investmentRate),
    categoryLimits: limits,
  }
}

export function monthsBetween(start: string, end: string): string[] {
  const result: string[] = []
  let current = start
  while (current <= end) {
    result.push(current)
    current = addMonths(current, 1)
  }
  return result
}
