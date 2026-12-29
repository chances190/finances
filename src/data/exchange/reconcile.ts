import {
  fundingAccountOf,
  grossPurchaseAmount,
  type Movement,
  refundAmount,
  refundableAmount,
} from '../../domain/ledger'

const EPSILON = 0.004

export type MatchAction = 'link' | 'overwrite' | 'keep'

export interface ImportPlan {
  movement: Movement
  candidates: Movement[]
  action: MatchAction | null
  targetId: string | null
}

export interface ImportCommit {
  additions: Movement[]
  updates: Movement[]
  unresolved: number
}

function matchKey(movement: Movement): string {
  const account = fundingAccountOf(movement) ?? ''
  return `${account}|${movement.date}|${grossPurchaseAmount(movement).toFixed(2)}`
}

function descriptionsMatch(left: string, right: string): boolean {
  const a = left.trim().toLowerCase()
  const b = right.trim().toLowerCase()
  if (!a || !b) return false
  return a === b || a.includes(b) || b.includes(a)
}

function refundCandidates(
  refund: Movement,
  purchases: Movement[],
  existing: Movement[],
): Movement[] {
  const account = fundingAccountOf(refund)
  const amount = refundAmount(refund)
  return purchases.filter((purchase) => {
    if (purchase.kind !== 'purchase') return false
    if (purchase.date > refund.date) return false
    if (fundingAccountOf(purchase) !== account) return false
    const available = refundableAmount(purchase, existing)
    if (available + EPSILON < amount) return false
    return (
      Math.abs(available - amount) <= EPSILON ||
      descriptionsMatch(purchase.description, refund.description)
    )
  })
}

export function planImport(incoming: Movement[], existing: Movement[]): ImportPlan[] {
  const byKey = new Map<string, Movement[]>()
  const purchases: Movement[] = []
  for (const movement of existing) {
    if (movement.kind !== 'purchase') continue
    purchases.push(movement)
    const key = matchKey(movement)
    const list = byKey.get(key)
    if (list) list.push(movement)
    else byKey.set(key, [movement])
  }

  const purchasePlans = new Map<number, ImportPlan>()
  const keptPurchases: Movement[] = []
  for (let index = 0; index < incoming.length; index++) {
    const movement = incoming[index]
    if (movement.kind !== 'purchase') continue
    const candidates = byKey.get(matchKey(movement)) ?? []
    if (candidates.length === 0) {
      purchasePlans.set(index, { movement, candidates, action: 'keep', targetId: null })
      const key = matchKey(movement)
      const list = byKey.get(key)
      if (list) list.push(movement)
      else byKey.set(key, [movement])
      keptPurchases.push(movement)
      continue
    }
    if (candidates.length === 1) {
      purchasePlans.set(index, {
        movement,
        candidates,
        action: 'link',
        targetId: candidates[0].id,
      })
      continue
    }
    purchasePlans.set(index, { movement, candidates, action: 'keep', targetId: null })
  }

  const refundPool = [...purchases, ...keptPurchases]
  const plans: ImportPlan[] = []
  for (let index = 0; index < incoming.length; index++) {
    const movement = incoming[index]
    if (movement.kind === 'purchase') {
      plans.push(purchasePlans.get(index) as ImportPlan)
      continue
    }
    if (movement.kind === 'refund') {
      const candidates = refundCandidates(movement, refundPool, existing)
      if (candidates.length === 0) {
        plans.push({ movement, candidates, action: 'keep', targetId: null })
      } else if (candidates.length === 1) {
        plans.push({ movement, candidates, action: 'link', targetId: candidates[0].id })
      } else {
        plans.push({ movement, candidates, action: 'keep', targetId: null })
      }
      continue
    }
    plans.push({ movement, candidates: [], action: 'keep', targetId: null })
  }

  return plans
}

export function isBlocked(plan: ImportPlan): boolean {
  return plan.action === null || (plan.action === 'link' && plan.targetId === null)
}

export function buildImportCommit(plans: ImportPlan[], existing: Movement[]): ImportCommit {
  const byId = new Map(existing.map((movement) => [movement.id, movement]))
  const additions: Movement[] = []
  const additionById = new Map<string, Movement>()
  const updates: Movement[] = []
  let unresolved = 0

  function upsertAddition(movement: Movement): void {
    const index = additions.findIndex((addition) => addition.id === movement.id)
    if (index >= 0) additions[index] = movement
    else additions.push(movement)
    additionById.set(movement.id, movement)
  }

  function applyPlan(plan: ImportPlan): void {
    if (plan.action === null) {
      unresolved += 1
      return
    }
    if (plan.movement.kind === 'refund') {
      if (plan.action === 'link') {
        if (plan.targetId === null) {
          unresolved += 1
          return
        }
        if (!byId.has(plan.targetId) && !additionById.has(plan.targetId)) {
          unresolved += 1
          return
        }
        const links = Array.from(new Set([...(plan.movement.links ?? []), plan.targetId]))
        upsertAddition({ ...plan.movement, links })
        return
      }
      upsertAddition(plan.movement)
      return
    }
    if (plan.action === 'keep') {
      upsertAddition(plan.movement)
      return
    }
    if (plan.targetId === null) {
      unresolved += 1
      return
    }

    const existingTarget = byId.get(plan.targetId)
    const additionTarget = existingTarget ? undefined : additionById.get(plan.targetId)
    if (!existingTarget && !additionTarget) {
      upsertAddition(plan.movement)
      return
    }

    const target = existingTarget ?? additionTarget
    if (plan.action === 'overwrite') {
      // Links are preserved so an installment plan keeps its root/sibling wiring.
      const next = { ...plan.movement, id: plan.targetId, links: target?.links }
      if (existingTarget) updates.push(next)
      else upsertAddition(next)
      return
    }

    if (target && plan.movement.importId && target.importId !== plan.movement.importId) {
      const next = { ...target, importId: plan.movement.importId }
      if (existingTarget) updates.push(next)
      else upsertAddition(next)
    }
  }

  for (const plan of plans) {
    if (plan.movement.kind !== 'refund') applyPlan(plan)
  }
  for (const plan of plans) {
    if (plan.movement.kind === 'refund') applyPlan(plan)
  }

  return { additions, updates, unresolved }
}
