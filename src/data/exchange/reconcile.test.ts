import { describe, expect, test } from 'bun:test'
import { buildIncome, buildPurchase, buildRefund, type Movement } from '../../domain/ledger'
import { buildImportCommit, planImport } from './reconcile'

function purchase(overrides: Partial<Parameters<typeof buildPurchase>[0]> = {}): Movement {
  const result = buildPurchase({
    id: 'p1',
    date: '2026-11-01',
    description: 'Dinner',
    amount: 100,
    category: 'Food',
    account: 'card',
    ...overrides,
  })
  if (!result.ok) throw new Error(result.reason)
  return result.value[0]
}

function income(id: string, overrides: Partial<Parameters<typeof buildIncome>[0]> = {}): Movement {
  const result = buildIncome({
    id,
    date: '2026-11-01',
    description: 'Salary',
    amount: 100,
    account: 'checking',
    category: 'Income',
    ...overrides,
  })
  if (!result.ok) throw new Error(result.reason)
  return result.value
}

function refund(id: string, purchase: Movement, overrides: Record<string, unknown> = {}): Movement {
  const result = buildRefund({
    id,
    date: '2026-11-05',
    description: 'Received back',
    amount: 100,
    account: 'card',
    purchase,
    ...overrides,
  })
  if (!result.ok) throw new Error(result.reason)
  return result.value
}

describe('planImport', () => {
  test('defaults a single date and amount match to link', () => {
    const existing = purchase({ id: 'e1', importId: 'old' })
    const incoming = purchase({ id: 'i1', description: 'Statement', importId: 'new' })

    const [plan] = planImport([incoming], [existing])

    expect(plan).toMatchObject({
      movement: incoming,
      candidates: [existing],
      action: 'link',
      targetId: 'e1',
    })
  })

  test('keeps new purchases and non-purchases', () => {
    const incoming = purchase({ id: 'i1' })
    const salary = income('i2')

    const [newPurchase, incomePlan] = planImport([incoming, salary], [])

    expect(newPurchase).toMatchObject({ candidates: [], action: 'keep', targetId: null })
    expect(incomePlan).toMatchObject({ candidates: [], action: 'keep', targetId: null })
  })

  test('adds separately when more than one candidate matches', () => {
    const incoming = purchase({ id: 'i1' })
    const existing = [
      purchase({ id: 'e1', description: 'Dinner A' }),
      purchase({ id: 'e2', description: 'Dinner B' }),
    ]

    const [plan] = planImport([incoming], existing)

    expect(plan).toMatchObject({ candidates: existing, action: 'keep', targetId: null })
  })

  test('keeps duplicate rows in the same batch separate', () => {
    const first = purchase({ id: 'i1', importId: 'a' })
    const second = purchase({ id: 'i2', importId: 'b' })

    const plans = planImport([first, second], [])

    expect(plans[0]).toMatchObject({ candidates: [], action: 'keep', targetId: null })
    expect(plans[1]).toMatchObject({ candidates: [], action: 'keep', targetId: null })
  })

  test('only links one incoming row to an existing purchase', () => {
    const existing = purchase({ id: 'e1' })
    const first = purchase({ id: 'i1', importId: 'a' })
    const second = purchase({ id: 'i2', importId: 'b' })

    const plans = planImport([first, second], [existing])

    expect(plans[0]).toMatchObject({ candidates: [existing], action: 'link', targetId: 'e1' })
    expect(plans[1]).toMatchObject({ candidates: [], action: 'keep', targetId: null })
  })

  test('matches the same date and value across payment accounts when no same-account match exists', () => {
    const existing = purchase({ id: 'e1', account: 'checking' })
    const incoming = purchase({ id: 'i1', account: 'voucher' })

    const [plan] = planImport([incoming], [existing])

    expect(plan).toMatchObject({ candidates: [existing], action: 'link', targetId: 'e1' })
  })

  test('prefers a same-account match over another account on the same date', () => {
    const card = purchase({ id: 'e1', account: 'card', description: 'Card dinner' })
    const checking = purchase({ id: 'e2', account: 'checking', description: 'Cash dinner' })
    const incoming = purchase({ id: 'i1', account: 'card' })

    const [plan] = planImport([incoming], [checking, card])

    expect(plan).toMatchObject({ candidates: [card], action: 'link', targetId: 'e1' })
  })

  test('matches credit card purchases processed up to two days later', () => {
    const existing = purchase({ id: 'e1', date: '2026-11-20', account: 'card' })
    const within = purchase({ id: 'i1', date: '2026-11-22', account: 'card' })
    const outside = purchase({ id: 'i2', date: '2026-11-23', account: 'card' })

    expect(planImport([within], [existing])[0]).toMatchObject({
      candidates: [existing],
      action: 'link',
    })
    expect(planImport([outside], [existing])[0]).toMatchObject({
      candidates: [],
      action: 'keep',
    })
  })

  test('links an imported income to an existing income with the same date and value', () => {
    const existing = income('e1', { method: 'Salary', description: 'Salary' })
    const incoming = income('i1', { method: 'Transfer', description: 'Transfer received' })

    const [plan] = planImport([incoming], [existing])

    expect(plan).toMatchObject({ candidates: [existing], action: 'link', targetId: 'e1' })
  })

  test('links a credit refund to a manually entered purchase in another account', () => {
    const existing = purchase({
      id: 'e1',
      date: '2026-08-15',
      description: 'Uber ride',
      amount: 50,
      account: 'checking',
    })
    const unlinkedRefund: Movement = {
      id: 'r1',
      date: '2026-08-20',
      kind: 'refund',
      description: 'Uber - NuPay',
      postings: [
        { account: 'card', amount: 13.93 },
        { account: 'expense', amount: -13.93, category: 'Other' },
      ],
    }

    const [plan] = planImport([unlinkedRefund], [existing])

    expect(plan).toMatchObject({ candidates: [existing], action: 'link', targetId: 'e1' })
  })

  test('links a partial credit refund when the merchant description matches', () => {
    const existing = purchase({
      id: 'e1',
      date: '2026-08-15',
      description: 'AliExpress',
      amount: 118.37,
      account: 'card',
    })
    const unlinkedRefund: Movement = {
      id: 'r1',
      date: '2026-09-05',
      kind: 'refund',
      description: 'Estorno de "Mp *Aliexpress" (AliExpress)',
      postings: [
        { account: 'card', amount: 50 },
        { account: 'expense', amount: -50, category: 'Other' },
      ],
    }

    const [plan] = planImport([unlinkedRefund], [existing])

    expect(plan).toMatchObject({ candidates: [existing], action: 'link', targetId: 'e1' })
  })

  test('links an imported refund to a matching purchase', () => {
    const existing = purchase({ id: 'e1' })
    const unlinkedRefund: Movement = {
      id: 'r1',
      date: '2026-11-05',
      kind: 'refund',
      description: 'Refund store',
      postings: [
        { account: 'card', amount: 100 },
        { account: 'expense', amount: -100, category: 'Other' },
      ],
    }

    const [refundPlan] = planImport([unlinkedRefund], [existing])

    expect(refundPlan).toMatchObject({
      movement: unlinkedRefund,
      candidates: [existing],
      action: 'link',
      targetId: 'e1',
    })
  })

  test('links a partial imported refund when the description matches', () => {
    const existing = purchase({ id: 'e1', description: 'Store', amount: 100 })
    const unlinkedRefund: Movement = {
      id: 'r1',
      date: '2026-11-05',
      kind: 'refund',
      description: 'Refund store',
      postings: [
        { account: 'card', amount: 30 },
        { account: 'expense', amount: -30, category: 'Other' },
      ],
    }

    const [refundPlan] = planImport([unlinkedRefund], [existing])

    expect(refundPlan).toMatchObject({
      candidates: [existing],
      action: 'link',
      targetId: 'e1',
    })
  })

  test('keeps an imported refund without a matching purchase', () => {
    const existing = purchase({ id: 'e1', amount: 80 })
    const unlinkedRefund: Movement = {
      id: 'r1',
      date: '2026-11-05',
      kind: 'refund',
      description: 'Refund store',
      postings: [
        { account: 'card', amount: 100 },
        { account: 'expense', amount: -100, category: 'Other' },
      ],
    }

    const [refundPlan] = planImport([unlinkedRefund], [existing])

    expect(refundPlan).toMatchObject({
      candidates: [],
      action: 'keep',
      targetId: null,
    })
  })

  test('adds separately when an imported refund matches several purchases', () => {
    const existing = [
      purchase({ id: 'e1', date: '2026-11-01' }),
      purchase({ id: 'e2', date: '2026-11-02' }),
    ]
    const unlinkedRefund: Movement = {
      id: 'r1',
      date: '2026-11-05',
      kind: 'refund',
      description: 'Refund store',
      postings: [
        { account: 'card', amount: 100 },
        { account: 'expense', amount: -100, category: 'Other' },
      ],
    }

    const [refundPlan] = planImport([unlinkedRefund], existing)

    expect(refundPlan).toMatchObject({ candidates: existing, action: 'keep', targetId: null })
  })

  test('links an imported refund to a purchase added in the same batch', () => {
    const incomingPurchase = purchase({ id: 'i1' })
    const unlinkedRefund: Movement = {
      id: 'r1',
      date: '2026-11-05',
      kind: 'refund',
      description: 'Refund store',
      postings: [
        { account: 'card', amount: 100 },
        { account: 'expense', amount: -100, category: 'Other' },
      ],
    }

    const [refundPlan, purchasePlan] = planImport([unlinkedRefund, incomingPurchase], [])

    expect(purchasePlan).toMatchObject({ action: 'keep' })
    expect(refundPlan).toMatchObject({
      candidates: [incomingPurchase],
      action: 'link',
      targetId: 'i1',
    })
  })
})

describe('buildImportCommit', () => {
  test('link attaches the new importId to the existing movement', () => {
    const existing = purchase({ id: 'e1', importId: 'old' })
    const incoming = purchase({ id: 'i1', importId: 'new' })

    const commit = buildImportCommit(planImport([incoming], [existing]), [existing])

    expect(commit).toEqual({
      additions: [],
      updates: [{ ...existing, importId: 'new' }],
      unresolved: 0,
    })
  })

  test('link without an incoming importId leaves the existing movement alone', () => {
    const existing = purchase({ id: 'e1', importId: 'old' })
    const incoming = purchase({ id: 'i1' })

    const commit = buildImportCommit(planImport([incoming], [existing]), [existing])

    expect(commit.additions).toHaveLength(0)
    expect(commit.updates).toHaveLength(0)
  })

  test('overwrite replaces the existing movement and keeps its links', () => {
    const existing = { ...purchase({ id: 'e1', importId: 'old' }), links: ['root'] }
    const incoming = purchase({ id: 'i1', description: 'Statement', importId: 'new' })

    const plans = planImport([incoming], [existing])
    plans[0].action = 'overwrite'
    const commit = buildImportCommit(plans, [existing])

    expect(commit.additions).toHaveLength(0)
    expect(commit.updates).toEqual([{ ...incoming, id: 'e1', links: ['root'] }])
  })

  test('keep adds the imported movement', () => {
    const incoming = purchase({ id: 'i1' })

    const commit = buildImportCommit(planImport([incoming], []), [])

    expect(commit.additions).toEqual([incoming])
    expect(commit.updates).toHaveLength(0)
  })

  test('counts unresolved matches and emits nothing for them', () => {
    const incoming = purchase({ id: 'i1' })
    const existing = [purchase({ id: 'e1' }), purchase({ id: 'e2' })]

    const plans = planImport([incoming], existing)
    plans[0].action = null
    const commit = buildImportCommit(plans, existing)

    expect(commit).toEqual({ additions: [], updates: [], unresolved: 1 })
  })

  test('adds duplicate batch rows separately', () => {
    const first = purchase({ id: 'i1', importId: 'a' })
    const second = purchase({ id: 'i2', importId: 'b' })

    const commit = buildImportCommit(planImport([first, second], []), [])

    expect(commit.additions).toEqual([first, second])
    expect(commit.updates).toHaveLength(0)
    expect(commit.unresolved).toBe(0)
  })

  test('link adds an imported refund linked to the matched purchase', () => {
    const existing = purchase({ id: 'e1' })
    const incoming = refund('r1', existing)

    const commit = buildImportCommit(planImport([incoming], [existing]), [existing])

    expect(commit.additions).toEqual([{ ...incoming, links: ['e1'] }])
    expect(commit.updates).toHaveLength(0)
    expect(commit.unresolved).toBe(0)
  })

  test('keep adds an unlinked refund without a matching purchase', () => {
    const unlinkedRefund: Movement = {
      id: 'r1',
      date: '2026-11-05',
      kind: 'refund',
      description: 'Refund store',
      postings: [
        { account: 'card', amount: 100 },
        { account: 'expense', amount: -100, category: 'Other' },
      ],
    }

    const commit = buildImportCommit(planImport([unlinkedRefund], []), [])

    expect(commit.additions).toEqual([unlinkedRefund])
    expect(commit.unresolved).toBe(0)
  })
})
