import { describe, expect, test } from 'bun:test'
import type { Budget } from '../domain/entities'
import {
  type BuildResult,
  buildAdjustment,
  buildIncome,
  buildPurchase,
  buildRefund,
  buildSettlement,
  buildTransfer,
  fundingAccountOf,
  incomeAmount,
  movementTotal,
  outstanding,
} from '../domain/ledger'
import { importJSON } from './backup/json'
import { importCSV, serializeCSV } from './exchange/csv'

const H = 'ref,date,kind,description,links,account,amount,category,counterparty,method'

const budget: Budget = {
  referenceMonth: '2026-07',
  plannedIncome: 5000,
  plannedMealVoucher: 0,
  investmentRate: 0.2,
  categoryLimits: { Food: 500 },
}

function unwrap<T>(result: BuildResult<T>): T {
  if (!result.ok) throw new Error(result.reason)
  return result.value
}

describe('importCSV', () => {
  test('parses an income movement from posting rows', () => {
    const csv = `${H}
r001,2026-07-05,income,Salary,,checking,5000,,,Salary
r001,2026-07-05,income,Salary,,income,-5000,Salary,,`
    const { movements, skippedRows } = importCSV(csv)

    expect(skippedRows).toEqual([])
    expect(movements).toHaveLength(1)
    expect(movements[0].kind).toBe('income')
    expect(movements[0].method).toBe('Salary')
    expect(incomeAmount(movements[0])).toBe(5000)
    expect(fundingAccountOf(movements[0])).toBe('checking')
  })

  test('throws on empty CSV', () => {
    expect(() => importCSV('')).toThrow()
  })

  test('throws if missing required columns', () => {
    expect(() => importCSV('date,description\n2026-01-01,test')).toThrow()
  })

  test('skips malformed rows', () => {
    const csv = `${H}
r001,2026-07-05,income,Salary,,checking,5000,,,Salary
r001,2026-07-05,income,Salary,,income,-5000,Salary,,
malformed-row-with-no-commas`
    const { movements, skippedRows } = importCSV(csv)

    expect(movements).toHaveLength(1)
    expect(skippedRows).toHaveLength(1)
    expect(skippedRows[0].line).toBe(4)
  })

  test('canonicalizes uppercase kind', () => {
    const csv = `${H}
r001,2026-07-05,PURCHASE,Buy,,checking,-10,,,
r001,2026-07-05,PURCHASE,Buy,,expense,10,Food,,`
    const { movements, skippedRows } = importCSV(csv)

    expect(skippedRows).toEqual([])
    expect(movements[0].kind).toBe('purchase')
    expect(fundingAccountOf(movements[0])).toBe('checking')
    expect(movementTotal(movements[0])).toBe(10)
  })

  test('imports receivable shares from receivable postings', () => {
    const csv = `${H}
r001,2026-07-10,purchase,Dinner,,checking,-300,,,
r001,2026-07-10,purchase,Dinner,,expense,50,Food,,
r001,2026-07-10,purchase,Dinner,,receivable,100,,Alice,
r001,2026-07-10,purchase,Dinner,,receivable,150,,Bob,`
    const { movements } = importCSV(csv)

    expect(movements).toHaveLength(1)
    expect(movementTotal(movements[0])).toBe(300)
    expect(outstanding(movements, 'receivable')).toEqual([
      { counterparty: 'Alice', amount: 100 },
      { counterparty: 'Bob', amount: 150 },
    ])
  })

  test('skips movements with unknown links', () => {
    const csv = `${H}
r001,2026-07-10,refund,Back,r999,card,20,Food,,
r001,2026-07-10,refund,Back,r999,expense,-20,Food,,`
    const { movements, skippedRows } = importCSV(csv)

    expect(movements).toEqual([])
    expect(skippedRows).toEqual([{ line: 2, reason: 'unknown link: "r999"' }])
  })
})

describe('CSV round-trip', () => {
  test('preserves installment links', () => {
    const installments = unwrap(
      buildPurchase({
        id: 'p1',
        date: '2026-07-01',
        description: 'TV',
        amount: 1200,
        category: 'Electronics',
        account: 'card',
        installments: 3,
      }),
    )

    const { movements, skippedRows } = importCSV(serializeCSV(installments))

    expect(skippedRows).toEqual([])
    expect(movements).toHaveLength(3)
    expect(movements.map((movement) => movement.date)).toEqual([
      '2026-07-01',
      '2026-07-31',
      '2026-08-31',
    ])
    expect(movements.map(movementTotal)).toEqual([400, 400, 400])
    expect(movements[1].links).toEqual([movements[0].id])
    expect(movements[2].links).toEqual([movements[0].id])
  })

  test('preserves every movement kind, postings, methods, and links', () => {
    const purchase = unwrap(
      buildPurchase({
        id: 'p1',
        date: '2026-07-10',
        month: '2026-08',
        description: 'Dinner',
        amount: 100,
        category: 'Food',
        account: 'card',
        shares: [{ counterparty: 'Alice', amount: 50 }],
      }),
    )[0]
    const payable = unwrap(
      buildPurchase({
        id: 'p2',
        date: '2026-07-15',
        description: 'Loan',
        amount: 70,
        category: 'Other',
        account: 'payable',
        counterparty: 'Bob',
      }),
    )[0]
    const refund = unwrap(
      buildRefund({
        id: 'f1',
        date: '2026-07-12',
        description: 'Back',
        amount: 20,
        account: 'card',
        purchase,
        existing: [purchase],
      }),
    )
    const income = unwrap(
      buildIncome({
        id: 'i1',
        date: '2026-07-05',
        description: 'Salary',
        amount: 5000,
        account: 'checking',
        method: 'Salary',
        category: 'Income',
      }),
    )
    const transfer = unwrap(
      buildTransfer({
        id: 't1',
        date: '2026-07-06',
        description: 'Move',
        amount: 200,
        from: 'checking',
        to: 'card',
      }),
    )
    const settlement = unwrap(
      buildSettlement(
        {
          id: 's1',
          date: '2026-07-20',
          description: 'Alice paid',
          direction: 'receivable',
          counterparty: 'Alice',
          cash: 40,
          cleared: 50,
          account: 'checking',
          links: [purchase.id],
        },
        [purchase],
      ),
    )
    const adjustment = unwrap(
      buildAdjustment({
        id: 'a1',
        date: '2026-07-21',
        description: 'Fix',
        account: 'cash',
        amount: 15,
      }),
    )
    const original = [purchase, payable, refund, income, transfer, settlement, adjustment]

    const { movements, skippedRows } = importCSV(serializeCSV(original))

    expect(skippedRows).toEqual([])
    expect(movements).toHaveLength(original.length)
    const byDescription = new Map(movements.map((movement) => [movement.description, movement]))
    for (const movement of original) {
      const copy = byDescription.get(movement.description)
      expect(copy).toMatchObject({ date: movement.date, kind: movement.kind })
      expect(copy?.postings).toEqual(movement.postings)
      expect(copy?.method).toBe(movement.method)
      expect(copy?.month).toBe(movement.month)
      expect(movementTotal(copy as NonNullable<typeof copy>)).toBe(movementTotal(movement))
    }
    const dinner = byDescription.get('Dinner')
    if (!dinner) throw new Error('missing Dinner')
    expect(byDescription.get('Back')?.links).toEqual([dinner.id])
  })
})

describe('JSON import', () => {
  test('reads a ledger snapshot', () => {
    const purchase = buildPurchase({
      id: 'p1',
      date: '2026-07-15',
      description: 'Test',
      amount: 150.5,
      category: 'Food',
      account: 'checking',
    })
    if (!purchase.ok) throw new Error(purchase.reason)

    const result = importJSON(JSON.stringify({ movements: purchase.value, budgets: [budget] }))

    expect(result.data.movements).toHaveLength(1)
    expect(result.data.budgets).toEqual([budget])
    expect(result.skippedMovements).toEqual([])
  })

  test('migrates a legacy snapshot', () => {
    const legacy = {
      transactions: [
        {
          id: 'i1',
          type: 'Income',
          date: '2026-07-05',
          description: 'Salary',
          amount: 5000,
          category: 'Income',
          paymentMethod: 'Salary',
        },
      ],
      budgets: [budget],
    }

    const result = importJSON(JSON.stringify(legacy))

    expect(result.data.movements).toHaveLength(1)
    expect(result.data.movements[0].kind).toBe('income')
    expect(result.data.budgets).toEqual([budget])
  })

  test('throws on malformed JSON', () => {
    expect(() => importJSON('{')).toThrow()
  })
})
