import { MONEY_EPSILON } from '@/domain/constants'
import {
  ACCOUNT_LABELS,
  CASH_ACCOUNTS,
  categoryOf,
  DEFAULT_CARD_CYCLE_DAY,
  type DisplayPaymentMethod,
  expenseAmount,
  type FundingAccount,
  fundingAccountOf,
  grossPurchaseAmount,
  incomeAmount,
  MOVEMENT_KIND_LABELS,
  type Movement,
  monthRelation,
  movementMonth,
  movementTotal,
  type OutstandingMovement,
  paymentMethodOf,
  refundAmount,
  settlementTotal,
  transferAccounts,
} from '@/domain/ledger'
import { formatCurrency } from '@/lib/currency'
import { PAYMENT_CSS_VARS } from '@/lib/theme'

export function paymentColorVar(method: DisplayPaymentMethod | null): string | undefined {
  return method ? `var(${PAYMENT_CSS_VARS[method]})` : undefined
}

export function paymentColorForMovement(movement: Movement): string | undefined {
  return paymentColorVar(paymentMethodOf(movement))
}

export function accountOf(movement: Movement): FundingAccount | null {
  if (movement.kind === 'transfer') {
    const accounts = transferAccounts(movement)
    return (accounts?.[0] as FundingAccount | undefined) ?? null
  }
  if (movement.kind === 'settlement') {
    const cash = movement.postings.find((posting) =>
      CASH_ACCOUNTS.includes(posting.account as (typeof CASH_ACCOUNTS)[number]),
    )
    return cash ? (cash.account as FundingAccount) : null
  }
  if (movement.kind === 'adjustment') {
    const posting = movement.postings.find((candidate) => candidate.account !== 'adjustment')
    return posting ? (posting.account as FundingAccount) : null
  }
  return fundingAccountOf(movement)
}

export function amountOf(movement: Movement): number {
  switch (movement.kind) {
    case 'purchase':
      return grossPurchaseAmount(movement)
    case 'income':
      return incomeAmount(movement)
    case 'refund':
      return refundAmount(movement)
    case 'settlement':
      return settlementTotal(movement)
    default:
      return movementTotal(movement)
  }
}

export function amountClass(movement: Movement): string {
  if (movement.kind === 'income' || movement.kind === 'refund') return 'text-positive'
  if (movement.kind === 'purchase') return 'text-foreground'
  return 'text-muted-foreground'
}

export function paymentLabelOf(movement: Movement): string {
  const method = paymentMethodOf(movement)
  if (method) return method
  const account = accountOf(movement)
  return account ? ACCOUNT_LABELS[account] : '—'
}

export function movementMeta(movement: Movement): string {
  const kind = MOVEMENT_KIND_LABELS[movement.kind]
  const payment = paymentMethodOf(movement) ?? '—'
  const category = categoryOf(movement)
  return `${movement.date} · ${kind} · ${payment}${category ? ` · ${category}` : ''}`
}

export function isFutureMovement(
  movement: Movement,
  cardCycleDay = DEFAULT_CARD_CYCLE_DAY,
): boolean {
  return monthRelation(movementMonth(movement, cardCycleDay)) === 'future'
}

export function formatMovementDate(date: string, now = new Date()): string {
  const hasYear = Number(date.slice(0, 4)) !== now.getFullYear()
  return new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(hasYear ? { year: 'numeric' as const } : {}),
  })
}

export function kindLabelOf(movement: Movement): string | null {
  if (
    movement.kind === 'purchase' ||
    movement.kind === 'income' ||
    movement.kind === 'settlement'
  ) {
    return null
  }
  return MOVEMENT_KIND_LABELS[movement.kind]
}

export function debtStatusOf(rows: OutstandingMovement[]): 'Paid' | 'Partial' | null {
  if (rows.length === 0) return null
  if (rows.every((row) => row.outstanding <= MONEY_EPSILON)) return 'Paid'
  if (rows.some((row) => row.settled > MONEY_EPSILON)) return 'Partial'
  return null
}

export function debtSummaryOf(movement: Movement, debtRows: OutstandingMovement[]): string {
  if (movement.kind !== 'purchase') return ''
  const payable = debtRows.find((row) => row.direction === 'payable')
  if (payable) return `Paid by ${payable.counterparty}`
  const receivable = debtRows.filter((row) => row.direction === 'receivable')
  if (receivable.length === 0) return ''
  if (receivable.length > 1) return `Split with ${receivable.length} people`
  const row = receivable[0]
  return row.total >= grossPurchaseAmount(movement) - 0.01
    ? `Paid for ${row.counterparty}`
    : `Split with ${row.counterparty}`
}

export function detailOf(movement: Movement, debtRows: OutstandingMovement[]): string {
  if (movement.kind === 'transfer') {
    const accounts = transferAccounts(movement)
    if (accounts) return `${ACCOUNT_LABELS[accounts[0]]} → ${ACCOUNT_LABELS[accounts[1]]}`
  }
  if (movement.kind === 'purchase') {
    const shares = debtRows.filter((row) => row.direction === 'receivable')
    if (shares.length > 0) {
      const people = shares
        .map((row) => {
          const amount = formatCurrency(
            row.outstanding > MONEY_EPSILON ? row.outstanding : row.total,
          ).replace(/ /g, '\u00A0')
          return `${row.counterparty} ${amount}${row.outstanding <= MONEY_EPSILON ? '\u00A0(paid)' : ''}`
        })
        .join(' · ')
      return `You ${formatCurrency(expenseAmount(movement))} · ${people}`
    }
    const payable = debtRows.find((row) => row.direction === 'payable')
    if (payable) {
      return `Paid by ${payable.counterparty}${payable.outstanding <= MONEY_EPSILON ? '\u00A0(paid)' : ''}`
    }
  }
  return ''
}
