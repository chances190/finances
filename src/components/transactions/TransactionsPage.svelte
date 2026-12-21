<script lang="ts">
import { FilterIcon, PlusSignIcon } from '@hugeicons/core-free-icons'
import { MediaQuery } from 'svelte/reactivity'
import HugeiconsIcon from '@/components/common/Icon.svelte'
import PageHeader from '@/components/common/PageHeader.svelte'
import SearchInput from '@/components/common/SearchInput.svelte'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { currentYM } from '@/domain/calculations'
import { activeCategoryNames, visibleCategoryNames } from '@/domain/categories'
import {
  accountForPaymentMethod,
  buildIncome,
  buildPurchase,
  categoryOf,
  type IncomePaymentMethod,
  type InstallmentInfo,
  installmentInfo,
  type Movement,
  movementMonth,
  type OutstandingMovement,
  outstandingMovements,
  PAYMENT_METHODS,
  type PaymentMethod,
  type ReimbursementSummary,
  reimbursementSummary,
} from '@/domain/ledger'
import { DESKTOP_QUERY } from '@/lib/breakpoints'
import { navigate, replaceQuery, router, setQueryParam } from '@/lib/router.svelte'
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
import TransactionFilters from './TransactionFilters.svelte'
import TransactionForm from './TransactionForm.svelte'
import TransactionsRail from './TransactionsRail.svelte'

const financeState = $derived(finance.state)
const desktop = new MediaQuery(DESKTOP_QUERY)

let editingMovement = $state<Movement | null>(null)
let showEditForm = $state(false)
let showAddForm = $state(false)
let refundPurchase = $state<Movement | null>(null)
let showFilters = $state(false)
let selectedId = $state<string | null>(null)
let detailOpen = $state(false)
let deepLinked = $state(false)

const sheetOverlay = 'sheet-overlay data-open:animate-none data-closed:animate-none'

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
  navigate(`/debts?movement=${movement.id}&settled=1`)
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

function handleDelete(id: string) {
  const target = financeState.movements.find((movement) => movement.id === id)
  if (!target) return

  const ids = new Set([target.id])
  if (target.kind === 'purchase') {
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
    for (const movement of financeState.movements) {
      if (movement.links?.some((linkedId) => ids.has(linkedId))) ids.add(movement.id)
    }
  }
  const auditId = finance.dispatchUndoable({ type: 'DELETE_MOVEMENTS', payload: [...ids] })
  toastUndo(
    ids.size > 1 ? 'Purchase and linked activity deleted' : 'Transaction deleted',
    auditId,
    'info',
  )
  detailOpen = false
}
</script>

<div class="space-y-4">
  <PageHeader title="Transactions">
    {#snippet actions()}
      <Button
        size="sm"
        class="h-10 text-xs sm:h-7"
        onclick={() => {
          showAddForm = true
        }}
      >
        <HugeiconsIcon icon={PlusSignIcon} size={16} /> Add Transaction
      </Button>
    {/snippet}
  </PageHeader>

  <div class="tx-workspace">
    <div class="tx-workspace-main space-y-4">
      <div class="panel tx-quick-add p-3">
        <SmartTransactionInput onAdd={handleSmartAdd} categories={quickAddCategories} />
      </div>

      <div class="space-y-1">
        <div class="tx-filter-bar">
          <SearchInput
            class="min-w-0 flex-1"
            placeholder="Search description..."
            value={localSearch}
            oninput={(event) => {
              localSearch = event.currentTarget.value
            }}
            aria-label="Search transactions"
          />

          {#if desktop.current}
            <div class="tx-filter-inline">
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
              />
            </div>
            {#if hasFilters}
              <button type="button" class="tx-filter-clear" onclick={clearFilters}>Clear</button>
            {/if}
          {:else}
            <Button
              variant="outline"
              class="h-10 shrink-0 rounded-[calc(var(--radius)*0.8)] text-xs font-semibold sm:h-8"
              onclick={() => {
                showFilters = true
              }}
            >
              <HugeiconsIcon icon={FilterIcon} size={16} class="size-3" />
              Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            </Button>
          {/if}
        </div>
        {#if hasFilters}
          <p class="px-0.5 text-[11px] font-semibold text-muted-foreground" aria-live="polite">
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
        hybrid={desktop.current}
        {emptyMessage}
        onSelect={selectMovement}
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
</div>

{#if selected && detailOpen}
  <Dialog bind:open={detailOpen}>
    <DialogContent variant="sheet" overlayClass={sheetOverlay} showCloseButton={false}>
      <DialogHeader
        class="flex flex-row items-center justify-between gap-0 border-b border-border px-1 pt-0.5 pb-2"
      >
        <DialogTitle class="text-xs font-semibold">Entry details</DialogTitle>
        <button
          type="button"
          aria-label="Close entry details"
          class="text-lg leading-none text-muted-foreground"
          onclick={() => {
            detailOpen = false
          }}
        >
          ×
        </button>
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
    <DialogContent variant="sheet" overlayClass={sheetOverlay} showCloseButton={false}>
      <DialogHeader
        class="flex flex-row items-center justify-between gap-0 border-b border-border px-1 pt-0.5 pb-2"
      >
        <DialogTitle class="text-xs font-semibold">Filters</DialogTitle>
        <button
          type="button"
          aria-label="Close filters"
          class="text-lg leading-none text-muted-foreground"
          onclick={() => {
            showFilters = false
          }}
        >
          ×
        </button>
      </DialogHeader>
      <div class="tx-filter-sheet">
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
          wide
        />
      </div>
      <Button
        variant="outline"
        class="mt-3 w-full rounded-[calc(var(--radius)*0.8)] py-2 text-xs"
        onclick={clearFilters}
      >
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

{#if refundPurchase}
  <RefundDialog
    purchase={refundPurchase}
    onOpenChange={(open) => {
      if (!open) refundPurchase = null
    }}
  />
{/if}
