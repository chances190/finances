import { MONEY_EPSILON } from '@/domain/constants'
import { daysSince, type OutstandingMovement } from '@/domain/ledger'
import { addCurrency, formatCurrency } from '@/lib/currency'

export type Relation = 'receivable' | 'payable'
export type DebtStatus = 'open' | 'partial' | 'settled'

export const DEBT_STATUS_OPTIONS: { value: DebtStatus; label: string }[] = [
  { value: 'open', label: 'Open' },
  { value: 'partial', label: 'Partial' },
  { value: 'settled', label: 'Settled' },
]

export function statusOf(row: OutstandingMovement): DebtStatus {
  if (row.outstanding <= MONEY_EPSILON) return 'settled'
  return row.settled > MONEY_EPSILON ? 'partial' : 'open'
}
export type ViewMode = 'purchase' | 'person'
export type DebtSort = 'due' | 'amount' | 'name'

export interface SettleTarget {
  rows: OutstandingMovement[]
}

export interface PurchaseGroup {
  movementId: string
  description: string
  date: string
  outstanding: number
  rows: OutstandingMovement[]
}

export interface PersonData {
  counterparty: string
  outstanding: number
  total: number
  count: number
  oldest: string
  allSettled: boolean
  anySettled: boolean
}

export const BADGE_GREEN = 'border-transparent bg-positive/15 text-positive'
export const BADGE_RED = 'border-transparent bg-destructive/15 text-destructive'
export const BADGE_AMBER = 'border-transparent bg-tertiary-container text-on-tertiary-container'

export const SORT_LABELS: Record<DebtSort, string> = {
  due: 'Due',
  amount: 'Amount',
  name: 'Name',
}

export function sumOutstanding(rows: OutstandingMovement[]): number {
  return rows.reduce((sum, row) => addCurrency(sum, row.outstanding), 0)
}

export function groupByPurchase(rows: OutstandingMovement[], sort: DebtSort): PurchaseGroup[] {
  const groups = new Map<string, PurchaseGroup>()
  for (const row of rows) {
    let group = groups.get(row.movementId)
    if (!group) {
      group = {
        movementId: row.movementId,
        description: row.description,
        date: row.date,
        outstanding: 0,
        rows: [],
      }
      groups.set(row.movementId, group)
    }
    group.rows.push(row)
    group.outstanding = addCurrency(group.outstanding, row.outstanding)
  }
  return [...groups.values()]
    .map((group) => ({
      ...group,
      rows: [...group.rows].sort((a, b) => b.outstanding - a.outstanding),
    }))
    .sort((a, b) => {
      if (sort === 'amount') return b.outstanding - a.outstanding
      if (sort === 'name') return a.description.localeCompare(b.description)
      return a.date.localeCompare(b.date) || b.outstanding - a.outstanding
    })
}

export function aggregate(rows: OutstandingMovement[]): PersonData[] {
  const map = new Map<string, PersonData>()
  for (const row of rows) {
    let entry = map.get(row.counterparty)
    if (!entry) {
      entry = {
        counterparty: row.counterparty,
        outstanding: 0,
        total: 0,
        count: 0,
        oldest: row.date,
        allSettled: true,
        anySettled: false,
      }
      map.set(row.counterparty, entry)
    }
    entry.outstanding = addCurrency(entry.outstanding, row.outstanding)
    entry.total = addCurrency(entry.total, row.total)
    entry.count += 1
    if (row.date < entry.oldest) entry.oldest = row.date
    entry.allSettled &&= row.outstanding <= MONEY_EPSILON
    entry.anySettled ||= row.settled > MONEY_EPSILON
  }
  return [...map.values()]
}

export function sortPeople(people: PersonData[], sort: DebtSort): PersonData[] {
  if (sort === 'amount') return [...people].sort((a, b) => b.outstanding - a.outstanding)
  if (sort === 'name') {
    return [...people].sort((a, b) => a.counterparty.localeCompare(b.counterparty))
  }
  return [...people].sort(
    (a, b) => a.oldest.localeCompare(b.oldest) || b.outstanding - a.outstanding,
  )
}

function formatDebtDate(date: string): string {
  const [year, month, day] = date.split('-')
  return year && month && day ? `${day}/${month}/${year}` : date
}

export function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

export function settlementHistory(row: OutstandingMovement): string {
  if (row.outstanding <= MONEY_EPSILON) {
    const dates = row.settlements.map((settlement) => formatDebtDate(settlement.date)).join(' · ')
    return dates ? `Settled · ${dates}` : ''
  }
  return row.settlements
    .map((settlement) =>
      [
        settlement.paid > MONEY_EPSILON ? `${formatCurrency(settlement.paid)} paid` : '',
        settlement.forgiven > MONEY_EPSILON
          ? `${formatCurrency(settlement.forgiven)} forgiven`
          : '',
        settlement.overpaid > MONEY_EPSILON
          ? `${formatCurrency(settlement.overpaid)} overpaid`
          : '',
        formatDebtDate(settlement.date),
      ]
        .filter(Boolean)
        .join(' · '),
    )
    .join(' · ')
}

export function urgencyOf(days: number): { label: string; color: string } {
  if (days > 30) return { label: `Overdue (${days}d)`, color: BADGE_RED }
  if (days > 15) return { label: `Aging (${days}d)`, color: BADGE_AMBER }
  return { label: `Recent (${days}d)`, color: BADGE_GREEN }
}

export function groupStatus(group: PurchaseGroup) {
  return group.outstanding <= MONEY_EPSILON
    ? { label: 'Paid', color: BADGE_GREEN }
    : urgencyOf(daysSince(group.date))
}
