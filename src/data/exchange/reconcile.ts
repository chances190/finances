import {
  fundingAccountOf,
  grossPurchaseAmount,
  incomeAmount,
  type Movement,
  refundAmount,
  refundableAmount,
} from '../../domain/ledger'

const EPSILON = 0.004

const DESCRIPTION_STOP_WORDS = new Set([
  'estorno',
  'refund',
  'reembolso',
  'reembolsada',
  'reembolsado',
  'compra',
  'pagamento',
  'recebido',
  'recebida',
  'enviada',
  'transferencia',
  'pix',
  'the',
  'and',
  'for',
  'from',
  'via',
  'open',
  'banking',
  'conta',
  'agencia',
  'banco',
  'ltda',
  'dos',
  'das',
  'uma',
  'com',
  'para',
  'por',
  'pelo',
  'pela',
])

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

function cents(value: number): number {
  return Math.round(value * 100)
}

function dayNumber(date: string): number {
  const [year, month, day] = date.split('-').map(Number)
  return Math.round(Date.UTC(year, month - 1, day) / 86400000)
}

function daysApart(left: string, right: string): number {
  return Math.abs(dayNumber(left) - dayNumber(right))
}

function descriptionTokens(text: string): string[] {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 3 && !DESCRIPTION_STOP_WORDS.has(token))
}

function descriptionsMatch(left: string, right: string): boolean {
  const a = descriptionTokens(left)
  const b = descriptionTokens(right)
  if (a.length === 0 || b.length === 0) return false
  if (a.some((token) => b.includes(token))) return true
  return a.some((leftToken) =>
    b.some(
      (rightToken) =>
        leftToken.length >= 5 &&
        rightToken.length >= 5 &&
        (leftToken.includes(rightToken) || rightToken.includes(leftToken)),
    ),
  )
}

function preferAccount(matches: Movement[], incoming: Movement): Movement[] {
  const account = fundingAccountOf(incoming)
  if (!account) return matches
  const sameAccount = matches.filter((candidate) => fundingAccountOf(candidate) === account)
  return sameAccount.length > 0 ? sameAccount : matches
}

function preferDescription(matches: Movement[], description: string): Movement[] {
  if (matches.length <= 1) return matches
  const similar = matches.filter((candidate) =>
    descriptionsMatch(candidate.description, description),
  )
  return similar.length > 0 ? similar : matches
}

function planFromCandidates(movement: Movement, candidates: Movement[]): ImportPlan {
  if (candidates.length === 0) {
    return { movement, candidates, action: 'keep', targetId: null }
  }
  if (candidates.length === 1) {
    return { movement, candidates, action: 'link', targetId: candidates[0].id }
  }
  return { movement, candidates, action: 'keep', targetId: null }
}

function purchaseCandidates(incoming: Movement, existing: Movement[]): Movement[] {
  const amount = cents(grossPurchaseAmount(incoming))
  const tolerance = fundingAccountOf(incoming) === 'card' ? 2 : 0
  const matches = existing.filter(
    (candidate) =>
      cents(grossPurchaseAmount(candidate)) === amount &&
      daysApart(candidate.date, incoming.date) <= tolerance,
  )
  return preferDescription(preferAccount(matches, incoming), incoming.description)
}

function incomeCandidates(incoming: Movement, existing: Movement[]): Movement[] {
  const amount = cents(incomeAmount(incoming))
  const matches = existing.filter(
    (candidate) =>
      cents(incomeAmount(candidate)) === amount && daysApart(candidate.date, incoming.date) <= 1,
  )
  return preferDescription(preferAccount(matches, incoming), incoming.description)
}

function refundCandidates(
  refund: Movement,
  purchases: Movement[],
  existing: Movement[],
): Movement[] {
  const amount = refundAmount(refund)
  const eligible = purchases.filter((purchase) => {
    if (purchase.kind !== 'purchase') return false
    if (purchase.date > refund.date) return false
    const available = refundableAmount(purchase, existing)
    if (available + EPSILON < amount) return false
    return (
      Math.abs(available - amount) <= EPSILON ||
      descriptionsMatch(purchase.description, refund.description)
    )
  })
  return preferDescription(preferAccount(eligible, refund), refund.description)
}

export function planImport(incoming: Movement[], existing: Movement[]): ImportPlan[] {
  const existingPurchases = existing.filter((movement) => movement.kind === 'purchase')
  const existingIncomes = existing.filter((movement) => movement.kind === 'income')
  const purchasePlans = new Map<number, ImportPlan>()
  const incomePlans = new Map<number, ImportPlan>()
  const keptPurchases: Movement[] = []
  const claimed = new Set<string>()

  for (let index = 0; index < incoming.length; index++) {
    const movement = incoming[index]
    if (movement.kind === 'purchase') {
      const candidates = purchaseCandidates(movement, existingPurchases).filter(
        (candidate) => !claimed.has(candidate.id),
      )
      const plan = planFromCandidates(movement, candidates)
      purchasePlans.set(index, plan)
      if (plan.action === 'link' && plan.targetId) claimed.add(plan.targetId)
      if (plan.action === 'keep') keptPurchases.push(movement)
    } else if (movement.kind === 'income') {
      const candidates = incomeCandidates(movement, existingIncomes).filter(
        (candidate) => !claimed.has(candidate.id),
      )
      const plan = planFromCandidates(movement, candidates)
      incomePlans.set(index, plan)
      if (plan.action === 'link' && plan.targetId) claimed.add(plan.targetId)
    }
  }

  const refundPool = [...existingPurchases, ...keptPurchases]
  const plans: ImportPlan[] = []
  for (let index = 0; index < incoming.length; index++) {
    const movement = incoming[index]
    if (movement.kind === 'purchase') {
      plans.push(purchasePlans.get(index) as ImportPlan)
      continue
    }
    if (movement.kind === 'income') {
      plans.push(incomePlans.get(index) as ImportPlan)
      continue
    }
    if (movement.kind === 'refund') {
      plans.push(planFromCandidates(movement, refundCandidates(movement, refundPool, existing)))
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
