import { resolveCategoryHue } from './category-colors'
import type { Budget, Category, FinanceData } from './entities'
import type { Movement } from './ledger'

export const RESERVED_CATEGORY_NAMES = ['Income', 'Other'] as const

export function categoryKey(name: string): string {
  return name.trim().toLocaleLowerCase()
}

export function isReservedCategory(name: string): boolean {
  const key = categoryKey(name)
  return RESERVED_CATEGORY_NAMES.some((reserved) => categoryKey(reserved) === key)
}

export function findCategory(categories: readonly Category[], name: string): Category | undefined {
  const key = categoryKey(name)
  return categories.find((category) => categoryKey(category.name) === key)
}

export function activeCategoryNames(categories: readonly Category[]): string[] {
  return categories
    .filter((category) => !category.removed)
    .map((category) => category.name)
    .sort((a, b) => a.localeCompare(b))
}

export function visibleCategoryNames(categories: readonly Category[]): string[] {
  return categories.map((category) => category.name).sort((a, b) => a.localeCompare(b))
}

export function activeSpendingCategoryNames(categories: readonly Category[]): string[] {
  return activeCategoryNames(categories).filter((name) => !isReservedCategory(name))
}

export function categoryUsages(
  data: FinanceData,
): Map<string, { entries: number; budgets: number }> {
  const usages = new Map<string, { entries: number; budgets: number }>()
  const usageOf = (key: string) => {
    let usage = usages.get(key)
    if (!usage) {
      usage = { entries: 0, budgets: 0 }
      usages.set(key, usage)
    }
    return usage
  }
  for (const movement of data.movements) {
    for (const posting of movement.postings) {
      if (posting.category) usageOf(categoryKey(posting.category)).entries += 1
    }
  }
  for (const budget of data.budgets) {
    for (const [category, value] of Object.entries(budget.categoryLimits)) {
      if (value > 0) usageOf(categoryKey(category)).budgets += 1
    }
  }
  return usages
}

export function categoryUsage(
  data: FinanceData,
  name: string,
): { entries: number; budgets: number } {
  return categoryUsages(data).get(categoryKey(name)) ?? { entries: 0, budgets: 0 }
}

export function normalizeCategoryData(data: FinanceData): FinanceData {
  const byKey = new Map<string, Category>()

  for (const category of data.categories ?? []) {
    const name = category.name.trim()
    if (!name) continue
    const key = categoryKey(name)
    if (byKey.has(key)) continue
    const reserved = RESERVED_CATEGORY_NAMES.find((candidate) => categoryKey(candidate) === key)
    byKey.set(key, {
      name: reserved ?? name,
      ...(category.icon ? { icon: category.icon } : {}),
      color: String(resolveCategoryHue(reserved ?? name, category.color)),
      removed: !reserved && category.removed === true,
    })
  }

  for (const reserved of RESERVED_CATEGORY_NAMES) {
    if (!byKey.has(categoryKey(reserved))) {
      byKey.set(categoryKey(reserved), {
        name: reserved,
        color: String(resolveCategoryHue(reserved)),
        removed: false,
      })
    }
  }

  function register(raw: string): string {
    const name = raw.trim()
    const key = categoryKey(name)
    const existing = byKey.get(key)
    if (existing) return existing.name
    byKey.set(key, {
      name,
      color: String(resolveCategoryHue(name)),
      removed: false,
    })
    return name
  }

  let movementsChanged = false
  const movements = data.movements.map((movement) => {
    let changed = false
    const postings = movement.postings.map((posting) => {
      if (!posting.category) return posting
      const name = register(posting.category)
      if (name === posting.category) return posting
      changed = true
      return { ...posting, category: name }
    })
    if (!changed) return movement
    movementsChanged = true
    return { ...movement, postings }
  })

  let budgetsChanged = false
  const budgets = data.budgets.map((budget) => {
    const limits: Record<string, number> = {}
    let changed = Boolean(budget.categoryIcons)
    for (const [raw, value] of Object.entries(budget.categoryLimits)) {
      if (!(value > 0) || !Number.isFinite(value)) {
        changed = true
        continue
      }
      const name = register(raw)
      if (name !== raw) changed = true
      const current = limits[name]
      if (current === undefined) limits[name] = value
      else {
        limits[name] = current + value
        changed = true
      }
    }
    if (Object.keys(limits).length !== Object.keys(budget.categoryLimits).length) changed = true
    if (!changed) return budget
    budgetsChanged = true
    const next = { ...budget, categoryLimits: limits }
    delete next.categoryIcons
    return next
  })

  for (const budget of data.budgets) {
    for (const [raw, icon] of Object.entries(budget.categoryIcons ?? {})) {
      if (!icon) continue
      const key = categoryKey(raw)
      const category = byKey.get(key)
      if (category && !category.icon) byKey.set(key, { ...category, icon })
    }
  }

  const referenced = new Set<string>()
  for (const movement of movements) {
    for (const posting of movement.postings) {
      if (posting.category) referenced.add(categoryKey(posting.category))
    }
  }
  for (const budget of budgets) {
    for (const [name, value] of Object.entries(budget.categoryLimits)) {
      if (value > 0) referenced.add(categoryKey(name))
    }
  }

  const categories = [...byKey.values()].filter(
    (category) =>
      !category.removed ||
      isReservedCategory(category.name) ||
      referenced.has(categoryKey(category.name)),
  )

  return {
    movements: movementsChanged ? movements : data.movements,
    budgets: budgetsChanged ? budgets : data.budgets,
    categories,
  }
}

export function createCategory(
  data: FinanceData,
  name: string,
  icon?: string,
  color?: string,
): FinanceData {
  const current = normalizeCategoryData(data)
  const nextName = name.trim()
  if (!nextName) return current
  const existing = findCategory(current.categories, nextName)
  if (!existing) {
    return normalizeCategoryData({
      ...current,
      categories: [
        ...current.categories,
        {
          name: nextName,
          ...(icon ? { icon } : {}),
          color: String(resolveCategoryHue(nextName, color)),
          removed: false,
        },
      ],
    })
  }
  if (!existing.removed) return current
  return normalizeCategoryData({
    ...current,
    categories: current.categories.map((category) =>
      category === existing
        ? {
            ...category,
            removed: false,
            ...(icon ? { icon } : {}),
            ...(color ? { color: String(resolveCategoryHue(existing.name, color)) } : {}),
          }
        : category,
    ),
  })
}

export function removeCategory(data: FinanceData, name: string): FinanceData {
  const current = normalizeCategoryData(data)
  const category = findCategory(current.categories, name)
  if (!category || category.removed || isReservedCategory(category.name)) return current
  return normalizeCategoryData({
    ...current,
    categories: current.categories.map((candidate) =>
      candidate === category ? { ...candidate, removed: true } : candidate,
    ),
  })
}

export function useCategoryAgain(data: FinanceData, name: string): FinanceData {
  const current = normalizeCategoryData(data)
  const category = findCategory(current.categories, name)
  if (!category?.removed) return current
  return normalizeCategoryData({
    ...current,
    categories: current.categories.map((candidate) =>
      candidate === category ? { ...candidate, removed: false } : candidate,
    ),
  })
}

export function setCategoryIcon(data: FinanceData, name: string, icon: string): FinanceData {
  const current = normalizeCategoryData(data)
  const category = findCategory(current.categories, name)
  if (!category) return current
  const nextIcon = icon.trim()
  return normalizeCategoryData({
    ...current,
    categories: current.categories.map((candidate) =>
      candidate === category
        ? {
            name: candidate.name,
            color: candidate.color,
            removed: candidate.removed,
            ...(nextIcon ? { icon: nextIcon } : {}),
          }
        : candidate,
    ),
  })
}

export function setCategoryColor(data: FinanceData, name: string, color: string): FinanceData {
  const current = normalizeCategoryData(data)
  const category = findCategory(current.categories, name)
  if (!category) return current
  return normalizeCategoryData({
    ...current,
    categories: current.categories.map((candidate) =>
      candidate === category
        ? { ...candidate, color: String(resolveCategoryHue(name, color)) }
        : candidate,
    ),
  })
}

function rewriteReferences(
  data: FinanceData,
  fromName: string,
  toName: string,
): { movements: Movement[]; budgets: Budget[] } {
  const fromKey = categoryKey(fromName)
  const movements = data.movements.map((movement) => {
    let changed = false
    const postings = movement.postings.map((posting) => {
      if (!posting.category || categoryKey(posting.category) !== fromKey) return posting
      changed = true
      return { ...posting, category: toName }
    })
    return changed ? { ...movement, postings } : movement
  })
  const budgets = data.budgets.map((budget) => {
    const limits: Record<string, number> = {}
    let changed = false
    for (const [name, value] of Object.entries(budget.categoryLimits)) {
      if (!(value > 0)) {
        changed = true
        continue
      }
      if (categoryKey(name) === fromKey) {
        limits[toName] = (limits[toName] ?? 0) + value
        changed = true
      } else {
        limits[name] = (limits[name] ?? 0) + value
      }
    }
    return changed ? { ...budget, categoryLimits: limits } : budget
  })
  return { movements, budgets }
}

export function renameCategory(data: FinanceData, from: string, to: string): FinanceData {
  const current = normalizeCategoryData(data)
  const source = findCategory(current.categories, from)
  if (!source || isReservedCategory(source.name)) return current
  const nextName = to.trim()
  if (!nextName) return current
  const target = findCategory(current.categories, nextName)
  if (target && target !== source) return mergeCategories(current, source.name, target.name)
  if (nextName === source.name) return current
  const rewritten = rewriteReferences(current, source.name, nextName)
  return normalizeCategoryData({
    ...current,
    ...rewritten,
    categories: current.categories.map((category) =>
      category === source ? { ...category, name: nextName } : category,
    ),
  })
}

export function mergeCategories(data: FinanceData, from: string, to: string): FinanceData {
  const current = normalizeCategoryData(data)
  const source = findCategory(current.categories, from)
  const target = findCategory(current.categories, to)
  if (!source || !target || source === target) return current
  if (isReservedCategory(source.name) || isReservedCategory(target.name)) return current

  const rewritten = rewriteReferences(current, source.name, target.name)
  const budgetLimits = rewritten.budgets.map((budget) => {
    const limits: Record<string, number> = {}
    for (const [name, value] of Object.entries(budget.categoryLimits)) {
      if (!(value > 0)) continue
      if (categoryKey(name) === categoryKey(target.name)) {
        limits[target.name] = (limits[target.name] ?? 0) + value
      } else {
        limits[name] = (limits[name] ?? 0) + value
      }
    }
    return { ...budget, categoryLimits: limits }
  })
  const icon = target.icon ?? source.icon
  const categories = current.categories
    .filter((category) => category !== source)
    .map((category) =>
      category === target
        ? {
            name: category.name,
            color: category.color,
            removed: false,
            ...(icon ? { icon } : {}),
          }
        : category,
    )

  return normalizeCategoryData({
    movements: rewritten.movements,
    budgets: budgetLimits,
    categories,
  })
}
