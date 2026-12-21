<script lang="ts">
import iconAdd from '@ktibow/iconset-material-symbols/add'
import iconAddNotes from '@ktibow/iconset-material-symbols/add-notes-rounded'
import iconCallSplit from '@ktibow/iconset-material-symbols/call-split'
import iconCategory from '@ktibow/iconset-material-symbols/category'
import iconCheckCircle from '@ktibow/iconset-material-symbols/check-circle'
import iconClose from '@ktibow/iconset-material-symbols/close'
import iconDelete from '@ktibow/iconset-material-symbols/delete'
import iconFilter from '@ktibow/iconset-material-symbols/filter-list'
import iconMoreVert from '@ktibow/iconset-material-symbols/more-vert'
import iconSelectAll from '@ktibow/iconset-material-symbols/select-all'
import { Icon } from 'm3-svelte'
import { MediaQuery } from 'svelte/reactivity'
import FieldError from '@/components/common/FieldError.svelte'
import PageHeader from '@/components/common/PageHeader.svelte'
import SearchInput from '@/components/common/SearchInput.svelte'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { MoneyInput } from '@/components/ui/money-input'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { currentYM, splitEvenlyAcrossParticipants } from '@/domain/calculations'
import { activeCategoryNames, visibleCategoryNames } from '@/domain/categories'
import {
  accountForPaymentMethod,
  buildIncome,
  buildPurchase,
  buildRefund,
  categoryOf,
  fundingAccountOf,
  grossPurchaseAmount,
  type IncomePaymentMethod,
  type InstallmentInfo,
  installmentInfo,
  localYMD,
  type Movement,
  movementMonth,
  type OutstandingMovement,
  outstandingMovements,
  PAYMENT_METHODS,
  type PaymentMethod,
  type PurchaseShare,
  type ReimbursementSummary,
  refundableAmount,
  reimbursementSummary,
} from '@/domain/ledger'
import { DESKTOP_QUERY } from '@/lib/breakpoints'
import { parseCurrency } from '@/lib/currency'
import { formatMonthLabel } from '@/lib/dates'
import { navigate, replaceQuery, router, setQueryParam } from '@/lib/router.svelte'
import { createScrollVisibility } from '@/lib/scroll.svelte'
import { finance } from '@/lib/stores/finance.svelte'
import { toast } from '@/lib/stores/toast.svelte'
import { toastUndo } from '@/lib/undo-toast'
import { getParamList } from '@/lib/url'
import './transactions.css'
import MovementDetail from './MovementDetail.svelte'
import MovementLedger from './MovementLedger.svelte'
import { paymentLabelOf } from './movement-display'
import RefundDialog from './RefundDialog.svelte'
import SmartTransactionInput from './SmartTransactionInput.svelte'
import type { SplitMode } from './split-types'
import TransactionFilters from './TransactionFilters.svelte'
import TransactionForm from './TransactionForm.svelte'
import TransactionsRail from './TransactionsRail.svelte'

const financeState = $derived(finance.state)
const desktop = new MediaQuery(DESKTOP_QUERY)
const scrollVisibility = createScrollVisibility()
const monthLabel = formatMonthLabel()

let editingMovement = $state<Movement | null>(null)
let showEditForm = $state(false)
let showAddForm = $state(false)
let refundPurchase = $state<Movement | null>(null)
let showFilters = $state(false)
let selectedId = $state<string | null>(null)
let detailOpen = $state(false)
let deepLinked = $state(false)
let selectedMovementIds = $state<Set<string>>(new Set())
let quickAddOpen = $state(false)
let bulkActionsOpen = $state(false)
let bulkCategoryOpen = $state(false)
let bulkSplitOpen = $state(false)
let bulkSplitMode = $state<SplitMode>('none')
let bulkSplitPeople = $state('')
let bulkSplitCustom = $state('')

const searchParams = $derived(new URLSearchParams(router.search))
const filterSearch = $derived(searchParams.get('search') ?? '')
const filterMonth = $derived(searchParams.get('month') ?? 'all')
const filterType = $derived(searchParams.get('type') ?? 'all')
const filterCategories = $derived(getParamList(searchParams, 'category'))
const filterPayments = $derived(getParamList(searchParams, 'payment'))
const filterCounterparties = $derived(getParamList(searchParams, 'person'))
const movementParam = $derived(searchParams.get('movement'))
const filterMovementId = $derived(
  movementParam && financeState.movements.some((movement) => movement.id === movementParam)
    ? movementParam
    : null,
)
const showValues = $derived(getParamList(searchParams, 'show'))
const linkedMovement = $derived(
  filterMovementId
    ? financeState.movements.find((movement) => movement.id === filterMovementId)
    : undefined,
)
const showReimbursements = $derived(
  showValues.includes('reimbursements') || linkedMovement?.kind === 'refund',
)
const showSettlements = $derived(
  showValues.includes('settlements') ||
    (linkedMovement !== undefined &&
      (linkedMovement.kind === 'settlement' ||
        linkedMovement.kind === 'transfer' ||
        linkedMovement.kind === 'adjustment')),
)

let localSearch = $state('')

$effect(() => {
  localSearch = filterSearch
})

$effect(() => {
  if (localSearch === filterSearch) return
  const timer = setTimeout(() => {
    updateParam('search', localSearch || null)
  }, 150)
  return () => clearTimeout(timer)
})

$effect(() => {
  if (desktop.current) detailOpen = false
})

$effect(() => {
  if (desktop.current || detailOpen || selectedId === null) return
  selectedId = null
})

$effect(() => {
  if (deepLinked || !filterMovementId) return
  selectedId = filterMovementId
  if (!desktop.current) detailOpen = true
  deepLinked = true
})

function applyParams(next: URLSearchParams, replace = true) {
  replaceQuery(next, replace)
}

function updateParam(key: string, value: string | string[] | null) {
  setQueryParam(key, value, { removeValues: ['all'] })
}

const months = $derived.by(() => {
  const values = new Set<string>()
  for (const movement of financeState.movements) values.add(movementMonth(movement))
  return [...values].sort().reverse()
})

const allCategories = $derived(visibleCategoryNames(financeState.categories))
const quickAddCategories = $derived(activeCategoryNames(financeState.categories))

const allCounterparties = $derived.by(() => {
  const names = new Set<string>()
  for (const movement of financeState.movements) {
    for (const posting of movement.postings) {
      if (posting.counterparty) names.add(posting.counterparty)
    }
  }
  return Array.from(names).sort()
})

const installmentsById = $derived.by(() => {
  const map = new Map<string, InstallmentInfo>()
  for (const movement of financeState.movements) {
    const info = installmentInfo(movement, financeState.movements)
    if (info) map.set(movement.id, info)
  }
  return map
})

const debtRowsById = $derived.by(() => {
  const map = new Map<string, OutstandingMovement[]>()
  for (const direction of ['receivable', 'payable'] as const) {
    for (const row of outstandingMovements(financeState.movements, direction)) {
      const rows = map.get(row.movementId)
      if (rows) rows.push(row)
      else map.set(row.movementId, [row])
    }
  }
  return map
})

const reimbursementsById = $derived.by(() => {
  const map = new Map<string, ReimbursementSummary>()
  for (const movement of financeState.movements) {
    if (movement.kind !== 'purchase') continue
    const summary = reimbursementSummary(movement, financeState.movements)
    if (summary.status !== 'none') map.set(movement.id, summary)
  }
  return map
})

const allPaymentMethods = $derived.by(() => {
  const labels = new Set<string>([...PAYMENT_METHODS, 'Someone else'])
  for (const movement of financeState.movements) labels.add(paymentLabelOf(movement))
  return Array.from(labels).sort()
})

function toggleShow(value: 'reimbursements' | 'settlements') {
  updateParam(
    'show',
    showValues.includes(value)
      ? showValues.filter((item) => item !== value)
      : [...showValues, value],
  )
}

const filtered = $derived.by(() => {
  let movements = financeState.movements
  if (filterMovementId) {
    movements = movements.filter((movement) => movement.id === filterMovementId)
  }
  if (filterType === 'Expense') {
    movements = movements.filter((movement) => movement.kind === 'purchase')
  } else if (filterType === 'Income') {
    movements = movements.filter((movement) => movement.kind === 'income')
  } else if (filterType === 'Other') {
    movements = movements.filter(
      (movement) =>
        (showSettlements &&
          (movement.kind === 'transfer' ||
            movement.kind === 'settlement' ||
            movement.kind === 'adjustment')) ||
        (showReimbursements && movement.kind === 'refund'),
    )
  }
  movements = movements.filter((movement) => {
    if (movement.kind === 'purchase' || movement.kind === 'income') return true
    if (movement.kind === 'refund') return showReimbursements
    return showSettlements
  })
  if (filterMonth !== 'all') {
    movements = movements.filter((movement) => movementMonth(movement) === filterMonth)
  }
  if (filterSearch) {
    const needle = filterSearch.toLowerCase()
    movements = movements.filter((movement) => movement.description.toLowerCase().includes(needle))
  }
  if (filterCategories.length > 0) {
    movements = movements.filter(
      (movement) =>
        categoryOf(movement) && filterCategories.includes(categoryOf(movement) as string),
    )
  }
  if (filterPayments.length > 0) {
    movements = movements.filter((movement) => filterPayments.includes(paymentLabelOf(movement)))
  }
  if (filterCounterparties.length > 0) {
    movements = movements.filter((movement) =>
      movement.postings.some(
        (posting) => posting.counterparty && filterCounterparties.includes(posting.counterparty),
      ),
    )
  }
  return movements
})

const activeFilterCount = $derived(
  (filterMovementId ? 1 : 0) +
    (filterType !== 'all' ? 1 : 0) +
    (filterMonth !== 'all' ? 1 : 0) +
    filterCategories.length +
    filterPayments.length +
    filterCounterparties.length,
)

const hasFilters = $derived(activeFilterCount > 0 || filterSearch !== '')
const selected = $derived(
  selectedId ? (filtered.find((movement) => movement.id === selectedId) ?? null) : null,
)
const selectedMovements = $derived(
  financeState.movements.filter((movement) => selectedMovementIds.has(movement.id)),
)
const selectionCount = $derived(selectedMovementIds.size)
const allVisibleSelected = $derived(
  filtered.length > 0 && filtered.every((movement) => selectedMovementIds.has(movement.id)),
)
const railMonth = $derived(filterMonth === 'all' ? currentYM() : filterMonth)
const emptyMessage = $derived(
  hasFilters
    ? 'No transactions match'
    : showReimbursements || showSettlements
      ? 'No activity yet.'
      : 'No spending transactions yet.',
)
const resultLabel = $derived(
  `${filtered.length} ${filtered.length === 1 ? 'transaction' : 'transactions'} found`,
)

function clearFilters() {
  applyParams(new URLSearchParams())
}

function selectMovement(movement: Movement) {
  selectedId = movement.id
  if (!desktop.current) detailOpen = true
}

function openEdit(movement: Movement) {
  detailOpen = false
  editingMovement = movement
  showEditForm = true
}

function goToDebt(movement: Movement) {
  navigate(`/debts?movement=${movement.id}`)
}

function openDebt(counterparty: string) {
  navigate(`/debts?person=${encodeURIComponent(counterparty)}`)
}

function handleSmartAdd(row: {
  description: string
  amount: number
  category: string | null
  paymentMethod: PaymentMethod | null
  kind: 'income' | 'expense' | null
  date: string
}) {
  if (row.amount <= 0) return
  const method: PaymentMethod =
    row.paymentMethod ?? (row.kind === 'income' ? 'Transfer' : 'Debit/PIX')
  const account = accountForPaymentMethod(method)

  if (row.kind === 'income') {
    const incomeMethod: IncomePaymentMethod =
      method === 'Salary' || method === 'Voucher Income' ? method : 'Transfer'
    const incomeAccount = accountForPaymentMethod(incomeMethod)
    const result = buildIncome({
      id: crypto.randomUUID(),
      date: row.date,
      description: row.description,
      amount: row.amount,
      account: incomeAccount === 'voucher' || incomeAccount === 'cash' ? incomeAccount : 'checking',
      method: incomeMethod,
      category: 'Income',
    })
    if (!result.ok) {
      toast(result.reason, 'error')
      return
    }
    const auditId = finance.dispatchUndoable({ type: 'ADD_MOVEMENTS', payload: [result.value] })
    toastUndo('Income added', auditId)
    return
  }

  const result = buildPurchase({
    id: crypto.randomUUID(),
    date: row.date,
    description: row.description,
    amount: row.amount,
    category: row.category ?? 'Other',
    account,
  })
  if (!result.ok) {
    toast(result.reason, 'error')
    return
  }
  const auditId = finance.dispatchUndoable({ type: 'ADD_MOVEMENTS', payload: result.value })
  toastUndo('Transaction added', auditId)
}

function toggleSelection(movement: Movement) {
  const next = new Set(selectedMovementIds)
  if (next.has(movement.id)) next.delete(movement.id)
  else next.add(movement.id)
  selectedMovementIds = next
}

function clearSelection() {
  selectedMovementIds = new Set()
}

function toggleSelectAll() {
  if (allVisibleSelected) {
    selectedMovementIds = new Set()
    return
  }
  selectedMovementIds = new Set(filtered.map((movement) => movement.id))
}

function expandDeleteIds(seedIds: Iterable<string>): Set<string> {
  const ids = new Set(seedIds)
  for (const id of [...ids]) {
    const target = financeState.movements.find((movement) => movement.id === id)
    if (target?.kind !== 'purchase') continue
    const rootId =
      target.links?.find((linkedId) =>
        financeState.movements.some(
          (movement) => movement.id === linkedId && movement.kind === 'purchase',
        ),
      ) ?? target.id
    for (const movement of financeState.movements) {
      if (
        movement.kind === 'purchase' &&
        (movement.id === rootId || movement.links?.includes(rootId))
      ) {
        ids.add(movement.id)
      }
    }
  }
  for (const movement of financeState.movements) {
    if (movement.links?.some((linkedId) => ids.has(linkedId))) ids.add(movement.id)
  }
  return ids
}

function withCategory(movement: Movement, category: string): Movement {
  let changed = false
  const postings = movement.postings.map((posting) => {
    if (posting.account === 'expense' || posting.account === 'income') {
      changed = true
      return { ...posting, category }
    }
    if (posting.category) {
      changed = true
      return { ...posting, category }
    }
    return posting
  })
  return changed ? { ...movement, postings } : movement
}

function bulkUpdateCategory(category: string) {
  const updates = selectedMovements
    .map((movement) => withCategory(movement, category))
    .filter((movement, index) => movement !== selectedMovements[index])
  if (updates.length === 0) {
    toast('No selected entries support a category', 'info')
    bulkCategoryOpen = false
    return
  }
  const auditId = finance.dispatchUndoable({ type: 'UPDATE_MOVEMENTS', payload: updates })
  bulkCategoryOpen = false
  bulkActionsOpen = false
  clearSelection()
  toastUndo(
    `Updated category on ${updates.length} ${updates.length === 1 ? 'entry' : 'entries'}`,
    auditId,
  )
}

function splitForThem(total: number, count: number): number[] {
  const cents = Math.round(total * 100)
  const base = Math.floor(cents / count)
  const remainder = cents % count
  return Array.from({ length: count }, (_, index) => (base + (index < remainder ? 1 : 0)) / 100)
}

function bulkApplySplit() {
  const people = bulkSplitPeople
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean)
  if (bulkSplitMode !== 'none' && people.length === 0) {
    toast('Enter at least one person', 'error')
    return
  }
  const customShare = parseCurrency(bulkSplitCustom)
  if (bulkSplitMode === 'custom' && customShare <= 0) {
    toast('Enter a custom share', 'error')
    return
  }

  const updates: Movement[] = []
  for (const movement of selectedMovements) {
    if (movement.kind !== 'purchase') continue
    if (movement.postings.some((posting) => posting.account === 'payable')) continue
    const account = fundingAccountOf(movement)
    if (!account || account === 'payable') continue
    const gross = grossPurchaseAmount(movement)
    if (gross <= 0) continue

    let shares: PurchaseShare[] = []
    if (bulkSplitMode === 'even') {
      const amounts = splitEvenlyAcrossParticipants(gross, people.length)
      shares = people.map((counterparty, index) => ({ counterparty, amount: amounts[index] ?? 0 }))
    } else if (bulkSplitMode === 'for-them') {
      const amounts = splitForThem(gross, people.length)
      shares = people.map((counterparty, index) => ({ counterparty, amount: amounts[index] ?? 0 }))
    } else if (bulkSplitMode === 'custom') {
      shares = people.map((counterparty) => ({ counterparty, amount: customShare }))
    }
    const shareTotal = shares.reduce((sum, share) => sum + Math.round(share.amount * 100), 0)
    if (shareTotal > Math.round(gross * 100)) {
      toast(`Shares exceed ${movement.description}`, 'error')
      return
    }

    const result = buildPurchase({
      id: movement.id,
      date: movement.date,
      description: movement.description,
      amount: gross,
      category: categoryOf(movement),
      account,
      shares,
      installments: 1,
      ...(movement.importId ? { importId: movement.importId } : {}),
    })
    if (!result.ok) {
      toast(result.reason, 'error')
      return
    }
    const built = result.value[0]
    updates.push({
      ...built,
      ...(movement.links ? { links: movement.links } : {}),
      ...(movement.importId ? { importId: movement.importId } : {}),
    })
  }

  if (updates.length === 0) {
    toast('No selected purchases can be split', 'info')
    bulkSplitOpen = false
    return
  }
  const auditId = finance.dispatchUndoable({ type: 'UPDATE_MOVEMENTS', payload: updates })
  bulkSplitOpen = false
  bulkActionsOpen = false
  clearSelection()
  toastUndo(
    `Updated split on ${updates.length} ${updates.length === 1 ? 'entry' : 'entries'}`,
    auditId,
  )
}

function bulkReimburse() {
  const existing = [...financeState.movements]
  const refunds: Movement[] = []
  for (const movement of selectedMovements) {
    if (movement.kind !== 'purchase') continue
    const available = refundableAmount(movement, existing)
    if (available <= 0.004) continue
    const result = buildRefund({
      id: crypto.randomUUID(),
      date: localYMD(),
      description: movement.description,
      amount: available,
      account: fundingAccountOf(movement) ?? 'checking',
      purchase: movement,
      existing,
      category: categoryOf(movement),
    })
    if (!result.ok) {
      toast(result.reason, 'error')
      return
    }
    refunds.push(result.value)
    existing.push(result.value)
  }
  if (refunds.length === 0) {
    toast('Nothing left to reimburse', 'info')
    return
  }
  const auditId = finance.dispatchUndoable({ type: 'ADD_MOVEMENTS', payload: refunds })
  bulkActionsOpen = false
  clearSelection()
  toastUndo(
    `Reimbursed ${refunds.length} ${refunds.length === 1 ? 'purchase' : 'purchases'}`,
    auditId,
  )
}

function bulkDelete() {
  const ids = expandDeleteIds(selectedMovementIds)
  const auditId = finance.dispatchUndoable({ type: 'DELETE_MOVEMENTS', payload: [...ids] })
  bulkActionsOpen = false
  clearSelection()
  detailOpen = false
  toastUndo(
    ids.size > 1 ? 'Selected entries and linked activity deleted' : 'Transaction deleted',
    auditId,
    'info',
  )
}

function handleDelete(id: string) {
  const target = financeState.movements.find((movement) => movement.id === id)
  if (!target) return

  const ids = expandDeleteIds([id])
  const auditId = finance.dispatchUndoable({ type: 'DELETE_MOVEMENTS', payload: [...ids] })
  toastUndo(
    ids.size > 1 ? 'Purchase and linked activity deleted' : 'Transaction deleted',
    auditId,
    'info',
  )
  detailOpen = false
}
</script>

{#snippet transactionFilters(wide: boolean)}
  <TransactionFilters
    {filterType}
    {filterMonth}
    {filterCategories}
    {filterPayments}
    {filterCounterparties}
    {months}
    {allCategories}
    {allPaymentMethods}
    {allCounterparties}
    showOtherType={showReimbursements || showSettlements}
    {showReimbursements}
    {showSettlements}
    onToggleReimbursements={() => toggleShow('reimbursements')}
    onToggleSettlements={() => toggleShow('settlements')}
    {updateParam}
    {wide}
  />
{/snippet}

<div class="space-y-4">
  {#if selectionCount === 0}
    <PageHeader title="Transactions" description={monthLabel}>
      {#snippet actions()}
        <Button
          class="hidden lg:inline-flex"
          variant="secondary"
          onclick={() => {
            showAddForm = true
          }}
        >
          <Icon icon={iconAdd} size={18} /> Add transaction
        </Button>
      {/snippet}
    </PageHeader>
  {:else}
    <div
      class="sticky top-[env(safe-area-inset-top)] z-30 -mx-3 flex h-10 items-center gap-1 rounded-[14px] bg-secondary-container px-1.5 text-on-secondary-container lg:top-[calc(65px+env(safe-area-inset-top))] lg:-mx-4"
    >
      <button
        type="button"
        aria-label="Clear selection"
        title="Clear selection"
        class="inline-flex size-9 items-center justify-center rounded-full transition-colors hover:bg-on-secondary-container/10"
        onclick={clearSelection}
      >
        <Icon icon={iconClose} size={20} />
      </button>
      <span class="min-w-0 flex-1 truncate px-1 text-[15px] font-medium">
        {selectionCount} selected
      </span>
      <button
        type="button"
        aria-label={allVisibleSelected ? 'Deselect all' : 'Select all'}
        title={allVisibleSelected ? 'Deselect all' : 'Select all'}
        class="inline-flex size-9 items-center justify-center rounded-full transition-colors hover:bg-on-secondary-container/10"
        onclick={toggleSelectAll}
      >
        <Icon icon={iconSelectAll} size={20} />
      </button>
      <button
        type="button"
        aria-label="Bulk actions"
        title="Bulk actions"
        class="inline-flex size-9 items-center justify-center rounded-full transition-colors hover:bg-on-secondary-container/10"
        onclick={() => {
          bulkActionsOpen = true
        }}
      >
        <Icon icon={iconMoreVert} size={20} />
      </button>
    </div>
  {/if}

  <div class="tx-workspace">
    <div class="tx-workspace-main space-y-4">
      <div
        class="space-y-1 bg-background pt-1 pb-1.5 transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none {selectionCount ===
        0
          ? 'sticky top-[env(safe-area-inset-top)] z-20 -mx-3 px-3 lg:top-[calc(65px+env(safe-area-inset-top))] lg:-mx-0 lg:px-0'
          : ''} {selectionCount === 0 && scrollVisibility.hidden
          ? '-translate-y-[calc(100%+0.25rem)] pointer-events-none opacity-0'
          : ''}"
      >
        <div class="tx-filter-bar">
          <SearchInput
            class="min-w-48 flex-1"
            placeholder="Search description..."
            value={localSearch}
            oninput={(event) => {
              localSearch = event.currentTarget.value
            }}
            aria-label="Search transactions"
          />

          {#if desktop.current}
            <div class="tx-filter-inline">
              {@render transactionFilters(false)}
            </div>
            {#if hasFilters}
              <button type="button" class="tx-filter-clear" onclick={clearFilters}>Clear</button>
            {/if}
          {:else}
            <button
              type="button"
              aria-label="Filters"
              title="Filters"
              class="relative flex size-11 shrink-0 items-center justify-center rounded-full bg-surface-container-high text-muted-foreground transition-colors hover:bg-primary-container hover:text-on-primary-container"
              onclick={() => {
                showFilters = true
              }}
            >
              <Icon icon={iconFilter} size={20} />
              {#if activeFilterCount > 0}
                <span
                  aria-hidden="true"
                  class="absolute top-2.5 right-2.5 size-1.5 rounded-full bg-primary"
                ></span>
              {/if}
            </button>
          {/if}
        </div>
        {#if hasFilters}
          <p
            class="px-1 text-[10.5px] font-medium tracking-[0.045em] text-muted-foreground uppercase"
            aria-live="polite"
          >
            {resultLabel}
          </p>
        {/if}
      </div>

      <MovementLedger
        movements={filtered}
        categories={financeState.categories}
        {debtRowsById}
        {reimbursementsById}
        {installmentsById}
        selectedId={selected?.id ?? null}
        selectedIds={selectedMovementIds}
        {emptyMessage}
        onSelect={selectMovement}
        onToggleSelect={toggleSelection}
      />
    </div>

    <TransactionsRail
      movements={financeState.movements}
      budgets={financeState.budgets}
      {selected}
      month={railMonth}
      onEdit={openEdit}
      onRefund={(movement) => {
        refundPurchase = movement
      }}
      onDelete={handleDelete}
      onGoToDebt={goToDebt}
      onOpenDebt={openDebt}
    />
  </div>

  {#if selectionCount === 0}
    <div
      class="fixed right-4 bottom-[calc(5.625rem+env(safe-area-inset-bottom))] z-30 flex origin-bottom-right flex-col items-center gap-2.5 transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none lg:bottom-6 {scrollVisibility.hidden
        ? 'translate-y-4 scale-90 pointer-events-none opacity-0'
        : ''}"
    >
      <button
        type="button"
        aria-label="Quick add"
        title="Quick add"
        class="flex size-14 items-center justify-center rounded-[16px] bg-primary-container text-on-primary-container shadow-[0_4px_10px_rgba(16,30,26,0.09)] transition-[transform,background-color] hover:bg-primary-container/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-95"
        onclick={() => {
          quickAddOpen = true
        }}
      >
        <Icon icon={iconAddNotes} size={24} />
      </button>
      <button
        type="button"
        aria-label="Add transaction"
        title="Add transaction"
        class="fab-accent flex size-[68px] items-center justify-center rounded-[20px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-95"
        onclick={() => {
          showAddForm = true
        }}
      >
        <Icon icon={iconAdd} size={30} />
      </button>
    </div>
  {/if}
</div>

{#if selected && detailOpen}
  <Dialog bind:open={detailOpen}>
    <DialogContent variant="sheet" class="overflow-visible">
      <DialogHeader>
        <DialogTitle>Entry details</DialogTitle>
      </DialogHeader>
      <MovementDetail
        movement={selected}
        allMovements={financeState.movements}
        onEdit={openEdit}
        onRefund={(movement) => {
          refundPurchase = movement
        }}
        onDelete={handleDelete}
        onGoToDebt={goToDebt}
      />
    </DialogContent>
  </Dialog>
{/if}

{#if showFilters}
  <Dialog bind:open={showFilters}>
    <DialogContent variant="sheet">
      <DialogHeader>
        <DialogTitle>Filters</DialogTitle>
      </DialogHeader>
      <div class="tx-filter-sheet">
        {@render transactionFilters(true)}
      </div>
      <Button variant="outline" class="mt-3 w-full" onclick={clearFilters}>
        Clear all filters
      </Button>
    </DialogContent>
  </Dialog>
{/if}

{#if showEditForm}
  <TransactionForm
    open
    onOpenChange={(open) => {
      showEditForm = open
      if (!open) editingMovement = null
    }}
    editMovement={editingMovement}
    onDelete={handleDelete}
  />
{/if}

{#if showAddForm}
  <TransactionForm
    open
    onOpenChange={(open) => {
      showAddForm = open
    }}
  />
{/if}

{#if quickAddOpen}
  <Dialog bind:open={quickAddOpen}>
    <DialogContent variant="sheet">
      <DialogHeader>
        <DialogTitle>Quick add</DialogTitle>
      </DialogHeader>
      <SmartTransactionInput
        onAdd={(row) => {
          handleSmartAdd(row)
          quickAddOpen = false
        }}
        categories={quickAddCategories}
      />
    </DialogContent>
  </Dialog>
{/if}

{#if bulkActionsOpen}
  <Dialog bind:open={bulkActionsOpen}>
    <DialogContent variant="sheet">
      <DialogHeader>
        <DialogTitle>{selectionCount} selected</DialogTitle>
      </DialogHeader>
      <div class="panel mt-1 flex flex-col divide-y divide-border overflow-hidden">
        <button
          type="button"
          class="flex min-h-[52px] items-center gap-2.5 px-3.5 text-left text-[14px] font-medium transition-colors hover:bg-primary/8"
          onclick={() => {
            bulkActionsOpen = false
            bulkCategoryOpen = true
          }}
        >
          <Icon icon={iconCategory} size={20} class="text-muted-foreground" />
          <span>Edit category</span>
        </button>
        <button
          type="button"
          class="flex min-h-[52px] items-center gap-2.5 px-3.5 text-left text-[14px] font-medium transition-colors hover:bg-primary/8"
          onclick={() => {
            bulkActionsOpen = false
            bulkSplitOpen = true
          }}
        >
          <Icon icon={iconCallSplit} size={20} class="text-muted-foreground" />
          <span>Edit split / debt</span>
        </button>
        <button
          type="button"
          class="flex min-h-[52px] items-center gap-2.5 px-3.5 text-left text-[14px] font-medium transition-colors hover:bg-primary/8"
          onclick={bulkReimburse}
        >
          <Icon icon={iconCheckCircle} size={20} class="text-muted-foreground" />
          <span>Reimburse purchases</span>
        </button>
        <button
          type="button"
          class="flex min-h-[52px] items-center gap-2.5 px-3.5 text-left text-[14px] font-medium text-destructive transition-colors hover:bg-destructive/10"
          onclick={bulkDelete}
        >
          <Icon icon={iconDelete} size={20} />
          <span>Delete selected</span>
        </button>
      </div>
    </DialogContent>
  </Dialog>
{/if}

{#if bulkCategoryOpen}
  <Dialog bind:open={bulkCategoryOpen}>
    <DialogContent variant="sheet">
      <DialogHeader>
        <DialogTitle>Edit category</DialogTitle>
      </DialogHeader>
      <div class="panel flex max-h-[55dvh] flex-col divide-y divide-border overflow-y-auto">
        {#each quickAddCategories as category (category)}
          <button
            type="button"
            class="flex min-h-[52px] shrink-0 items-center gap-2.5 px-3.5 text-left text-[14px] font-medium hover:bg-primary/8"
            onclick={() => bulkUpdateCategory(category)}
          >
            <Icon icon={iconCategory} size={20} class="text-muted-foreground" />
            <span>{category}</span>
          </button>
        {/each}
      </div>
    </DialogContent>
  </Dialog>
{/if}

{#if bulkSplitOpen}
  <Dialog bind:open={bulkSplitOpen}>
    <DialogContent variant="sheet">
      <DialogHeader>
        <DialogTitle>Edit split / debt</DialogTitle>
      </DialogHeader>
      <form
        class="space-y-4"
        onsubmit={(event) => {
          event.preventDefault()
          bulkApplySplit()
        }}
      >
        <SegmentedControl
          aria-label="Bulk split mode"
          class="w-full"
          value={bulkSplitMode}
          onValueChange={(value) => {
            bulkSplitMode = value as SplitMode
          }}
          options={[
            { value: 'none', label: 'Only me' },
            { value: 'even', label: 'Evenly' },
            { value: 'for-them', label: 'For them' },
            { value: 'custom', label: 'Custom' },
          ]}
        />
        {#if bulkSplitMode !== 'none'}
          <div class="space-y-1">
            <Label for="bulk-split-people">Person name(s)</Label>
            <Input
              id="bulk-split-people"
              placeholder="Pai, Carol, Marcos"
              value={bulkSplitPeople}
              oninput={(event) => {
                bulkSplitPeople = event.currentTarget.value
              }}
            />
          </div>
          {#if bulkSplitMode === 'custom'}
            <div class="space-y-1">
              <Label for="bulk-split-custom">Custom share per person (R$)</Label>
              <MoneyInput
                id="bulk-split-custom"
                value={bulkSplitCustom}
                onValueChange={(value) => {
                  bulkSplitCustom = value
                }}
              />
            </div>
          {/if}
          {#if bulkSplitPeople.trim() === ''}
            <FieldError message="Enter at least one person" />
          {/if}
        {/if}
        <Button type="submit" class="w-full">Apply split</Button>
      </form>
    </DialogContent>
  </Dialog>
{/if}

{#if refundPurchase}
  <RefundDialog
    purchase={refundPurchase}
    onOpenChange={(open) => {
      if (!open) refundPurchase = null
    }}
  />
{/if}
