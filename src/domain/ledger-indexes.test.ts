import { describe, expect, test } from 'bun:test'
import { type BuildResult, buildPurchase, buildRefund, type Movement } from './ledger'
import { ledgerIndex, outstandingIndex } from './ledger-indexes'

function must<T>(result: BuildResult<T>): T {
  if (!result.ok) throw new Error(result.reason)
  return result.value
}

describe('ledger indexes', () => {
  test('groups outstanding rows by movement and indexes installments and refunds', () => {
    const installments = must(
      buildPurchase({
        id: 'p1',
        date: '2026-11-01',
        description: 'Dinner',
        amount: 100,
        category: 'Food',
        account: 'card',
        shares: [{ counterparty: 'Ana', amount: 40 }],
        installments: 2,
      }),
    )
    const [first, second] = installments
    const refund = must(
      buildRefund({
        id: 'r1',
        date: '2026-11-03',
        description: 'Refund',
        amount: 20,
        account: 'card',
        purchase: first,
        existing: installments,
      }),
    )
    const movements: Movement[] = [...installments, refund]
    const index = ledgerIndex(movements)
    const outstanding = outstandingIndex(movements)

    expect(index.movementsById.get('p1')).toBe(first)
    expect(index.installmentsById.get(second.id)).toEqual({
      index: 1,
      total: 2,
      rootId: 'p1',
    })
    expect(index.reimbursementsById.get('p1')).toMatchObject({
      status: 'partial',
      reimbursed: 20,
    })
    expect(index.receivable).toEqual(outstanding.receivable)
    expect(index.payable).toEqual(outstanding.payable)
    expect(index.rowsById).toEqual(outstanding.rowsById)
    expect(index.rowsById.get(first.id)).toHaveLength(1)
    expect(index.rowsById.get(second.id)).toHaveLength(1)
  })
})
