import type { Movement } from './ledger'

export interface Budget {
  referenceMonth: string
  plannedIncome: number
  plannedMealVoucher: number
  investmentRate: number
  categoryLimits: Record<string, number>
  categoryIcons?: Record<string, string>
}

export interface Category {
  name: string
  icon?: string
  color?: string
  removed: boolean
}

export interface FinanceData {
  movements: Movement[]
  budgets: Budget[]
  categories: Category[]
}

export interface AuditEntry {
  id: string
  timestamp: number
  description: string
  snapshot: Pick<FinanceData, 'movements' | 'budgets' | 'categories'>
  forwardSnapshot?: Pick<FinanceData, 'movements' | 'budgets' | 'categories'>
  actionType: string
}
