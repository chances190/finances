<script lang="ts">
import { CheckmarkCircle02Icon, PercentIcon, Undo02Icon } from '@hugeicons/core-free-icons'
import iconFilter from '@ktibow/iconset-material-symbols/filter-list'
import iconGroup from '@ktibow/iconset-material-symbols/group'
import iconReceipt from '@ktibow/iconset-material-symbols/receipt-long'
import { MediaQuery } from 'svelte/reactivity'
import DebouncedSearchInput from '@/components/common/DebouncedSearchInput.svelte'
import EmptyState from '@/components/common/EmptyState.svelte'
import HugeiconsIcon from '@/components/common/Icon.svelte'
import MaterialIcon from '@/components/common/MaterialIcon.svelte'
import PageHeader from '@/components/common/PageHeader.svelte'
import FilterGroup from '@/components/transactions/FilterGroup.svelte'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select'
import {
  buildSettlement,
  counterpartyOf,
  localYMD,
  type Movement,
  type OutstandingMovement,
  outstandingMovements,
} from '@/domain/ledger'
import { DESKTOP_QUERY } from '@/lib/breakpoints'
import { addCurrency, formatCurrency } from '@/lib/currency'
import {
  navigate,
  replaceQuery,
  router,
  setQueryParam,
  toggleQueryParam,
} from '@/lib/router.svelte'
import { createScrollVisibility } from '@/lib/scroll.svelte'
import { finance } from '@/lib/stores/finance.svelte'
import { toast } from '@/lib/stores/toast.svelte'
import { toastUndo } from '@/lib/undo-toast'
import { getParamList } from '@/lib/url'
import DebtPersonTable from './DebtPersonTable.svelte'
import DebtPurchaseTable from './DebtPurchaseTable.svelte'
import {
  aggregate,
  BADGE_GREEN,
  DEBT_STATUS_OPTIONS,
  type DebtSort,
  groupByPurchase,
  groupStatus,
  initialsOf,
  type PersonData,
  type PurchaseGroup,
  type SettleTarget,
  SORT_LABELS,
  settlementHistory,
  sortPeople,
  statusOf,
  sumOutstanding,
  type ViewMode,
} from './debt-helpers'
import SettleDebtDialog from './SettleDebtDialog.svelte'

interface SectionData {
  active: OutstandingMovement[]
  total: number
  groups: PurchaseGroup[]
  people: PersonData[]
}

const financeState = $derived(finance.state)
const isDesktop = new MediaQuery(DESKTOP_QUERY)
const scrollVisibility = createScrollVisibility()

const searchParams = $derived(new URLSearchParams(router.search))
const viewMode = $derived<ViewMode>(searchParams.get('view') === 'person' ? 'person' : 'purchase')
const movementParam = $derived(searchParams.get('movement'))
const sortParam = $derived(searchParams.get('sort'))
const sort = $derived<DebtSort>(sortParam === 'amount' || sortParam === 'name' ? sortParam : 'due')
const search = $derived(searchParams.get('search') ?? '')
const personFilter = $derived(getParamList(searchParams, 'person'))
const statusFilter = $derived(getParamList(searchParams, 'status'))

let target = $state<SettleTarget | null>(null)
let showFilters = $state(false)

const movementsById = $derived(
  new Map(financeState.movements.map((movement) => [movement.id, movement])),
)
const movementFilter = $derived(
  movementParam && movementsById.has(movementParam) ? movementParam : null,
)

const debts = $derived({
  receivable: outstandingMovements(financeState.movements, 'receivable'),
  payable: outstandingMovements(financeState.movements, 'payable'),
})

const payableTotal = $derived(sumOutstanding(debts.payable))
const receivableTotal = $derived(sumOutstanding(debts.receivable))
const openSummary = $derived.by(() => {
  const rows = [...debts.receivable, ...debts.payable].filter((row) => row.outstanding > 0.004)
  if (rows.length === 0) return 'No open debts'
  const people = new Set(rows.map((row) => row.counterparty)).size
  return `${people} ${people === 1 ? 'person' : 'people'} · ${formatCurrency(sumOutstanding(rows))} open`
})

const receivableRows = $derived(
  movementFilter
    ? debts.receivable.filter((row) => row.movementId === movementFilter)
    : debts.receivable,
)
const payableRows = $derived(
  movementFilter ? debts.payable.filter((row) => row.movementId === movementFilter) : debts.payable,
)

const needle = $derived(search.trim().toLowerCase())

function matchingPurchases(rows: OutstandingMovement[]): OutstandingMovement[] {
  if (!needle) return rows
  const matched = new Set(
    rows
      .filter(
        (row) =>
          row.description.toLowerCase().includes(needle) ||
          row.counterparty.toLowerCase().includes(needle),
      )
      .map((row) => row.movementId),
  )
  return rows.filter((row) => matched.has(row.movementId))
}

function matchesFilters(rows: OutstandingMovement[]): OutstandingMovement[] {
  const byPerson = personFilter.length
    ? rows.filter((row) => personFilter.includes(row.counterparty))
    : rows
  if (statusFilter.length === 0) return byPerson
  return byPerson.filter((row) => statusFilter.includes(statusOf(row)))
}

const visibleReceivable = $derived(
  movementFilter ? receivableRows : matchingPurchases(matchesFilters(receivableRows)),
)
const visiblePayable = $derived(
  movementFilter ? payableRows : matchingPurchases(matchesFilters(payableRows)),
)

const allPeople = $derived(
  [...new Set([...debts.receivable, ...debts.payable].map((row) => row.counterparty))].sort(
    (a, b) => a.localeCompare(b),
  ),
)

const hasAny = $derived(debts.receivable.length > 0 || debts.payable.length > 0)

function sectionOf(rows: OutstandingMovement[]): SectionData {
  return {
    active: rows,
    total: sumOutstanding(rows),
    groups: groupByPurchase(rows, sort),
    people: sortPeople(aggregate(rows), sort),
  }
}

const payableOpenData = $derived(sectionOf(visiblePayable.filter((row) => row.outstanding > 0.004)))
const payableSettledData = $derived(
  sectionOf(visiblePayable.filter((row) => row.outstanding <= 0.004)),
)
const receivableOpenData = $derived(
  sectionOf(visibleReceivable.filter((row) => row.outstanding > 0.004)),
)
const receivableSettledData = $derived(
  sectionOf(visibleReceivable.filter((row) => row.outstanding <= 0.004)),
)

function applyParams(next: URLSearchParams) {
  replaceQuery(next)
}

function updateParam(key: string, value: string | string[] | null) {
  setQueryParam(key, value)
}

function toggleListParam(key: string, selected: string[], value: string, on: boolean) {
  toggleQueryParam(key, selected, value, on)
}

const activeFilterCount = $derived(
  (movementFilter ? 1 : 0) + personFilter.length + statusFilter.length,
)
const hasFilters = $derived(activeFilterCount > 0 || search !== '')

function clearFilters() {
  applyParams(new URLSearchParams())
}

function handleView(item: { counterparty: string; movementId?: string }) {
  if (item.movementId) navigate(`/?movement=${encodeURIComponent(item.movementId)}`)
  else navigate(`/?person=${encodeURIComponent(item.counterparty)}`)
}

function openPurchase(group: PurchaseGroup) {
  handleView({ counterparty: group.rows[0].counterparty, movementId: group.movementId })
}

function recordSettlements(rows: OutstandingMovement[]) {
  if (rows.length === 0) return
  const movements: Movement[] = []
  let settled = 0
  for (const row of rows) {
    const result = buildSettlement(
      {
        id: crypto.randomUUID(),
        date: localYMD(),
        description: `Settled with ${row.counterparty}`,
        direction: row.direction,
        counterparty: row.counterparty,
        cash: row.outstanding,
        cleared: row.outstanding,
        account: 'checking',
        links: [row.movementId],
      },
      finance.state.movements,
    )
    if (!result.ok) {
      toast(result.reason, 'error')
      return
    }
    movements.push(result.value)
    settled = addCurrency(settled, row.outstanding)
  }

  const auditId = finance.dispatchUndoable({ type: 'ADD_MOVEMENTS', payload: movements })
  toastUndo(`${formatCurrency(settled)} settled`, auditId)
}

function revokeSettlement(row: OutstandingMovement) {
  const ids = finance.state.movements
    .filter(
      (movement) =>
        movement.kind === 'settlement' &&
        movement.links?.includes(row.movementId) &&
        counterpartyOf(movement) === row.counterparty,
    )
    .map((movement) => movement.id)
  if (ids.length === 0) return
  const auditId = finance.dispatchUndoable({ type: 'DELETE_MOVEMENTS', payload: ids })
  toastUndo('Settlement undone', auditId, 'info')
}

function targetFor(person: PersonData, rows: OutstandingMovement[]): SettleTarget {
  return {
    rows: rows.filter((row) => row.counterparty === person.counterparty && row.outstanding > 0.004),
  }
}
</script>

{#snippet personStatus(person: PersonData)}
  {#if person.allSettled}
    <Badge variant="outline" class={BADGE_GREEN}>Paid</Badge>
  {:else if person.anySettled}
    <span title="Partially paid">
      <HugeiconsIcon
        icon={PercentIcon}
        size={16}
        class="size-3.5 text-tertiary"
        aria-label="Partially paid"
      />
    </span>
  {/if}
{/snippet}

{#snippet debtorControls(row: OutstandingMovement, size: string)}
  {#if row.outstanding <= 0.004}
    <Button
      variant="ghost"
      size="icon"
      class="{size} shrink-0"
      title={`Undo settlement for ${row.counterparty}`}
      aria-label={`Undo settlement for ${row.counterparty}`}
      onclick={(event) => {
        event.stopPropagation()
        revokeSettlement(row)
      }}
    >
      <HugeiconsIcon icon={Undo02Icon} size={16} class="size-4" />
    </Button>
  {:else}
    <Button
      variant="ghost"
      size="icon"
      class="{size} shrink-0"
      title={`Settle a different amount with ${row.counterparty}`}
      aria-label={`Settle a different amount with ${row.counterparty}`}
      onclick={(event) => {
        event.stopPropagation()
        target = { rows: [row] }
      }}
    >
      <HugeiconsIcon icon={PercentIcon} size={16} class="size-4" />
    </Button>
    <Button
      variant="ghost"
      size="icon"
      class="{size} shrink-0"
      title={`Settle ${formatCurrency(row.outstanding)} from ${row.counterparty}`}
      aria-label={`Settle ${formatCurrency(row.outstanding)} from ${row.counterparty}`}
      onclick={(event) => {
        event.stopPropagation()
        recordSettlements([row])
      }}
    >
      <HugeiconsIcon icon={CheckmarkCircle02Icon} size={16} class="size-4" />
    </Button>
  {/if}
{/snippet}

{#snippet debtorLine(row: OutstandingMovement)}
  <div class="flex min-w-0 items-center gap-2">
    <span
      class="grid size-8 shrink-0 place-items-center rounded-[9px] text-[12px] font-semibold {row.outstanding >
      0.004
        ? 'bg-secondary-container text-primary'
        : 'bg-surface-container-high text-muted-foreground'}"
      aria-hidden="true"
    >
      {initialsOf(row.counterparty)}
    </span>
    <button
      type="button"
      class="flex min-w-0 flex-1 items-center gap-2 text-left"
      onclick={() => handleView({ counterparty: row.counterparty, movementId: row.movementId })}
    >
      <span class="min-w-0 flex-1">
        <span
          class="block truncate text-[12px] leading-tight text-muted-foreground {row.outstanding >
          0.004
            ? ''
            : 'line-through'}"
        >
          <span class="font-medium text-foreground">{row.counterparty}</span>
        </span>
        {#if settlementHistory(row)}
          <span class="block truncate text-[10.5px] leading-tight text-muted-foreground">
            {settlementHistory(row)}
          </span>
        {:else if row.outstanding <= 0.004}
          <span class="block truncate text-[10.5px] leading-tight text-muted-foreground"
            >Settled</span
          >
        {/if}
      </span>
      <span
        class="shrink-0 font-mono text-[12.5px] tabular-nums {row.outstanding > 0.004
          ? ''
          : 'text-muted-foreground line-through'}"
      >
        {formatCurrency(row.outstanding > 0.004 ? row.outstanding : row.total)}
      </span>
    </button>
    {@render debtorControls(row, 'size-9')}
  </div>
{/snippet}

{#snippet purchaseCards(groups: PurchaseGroup[])}
  <div class="space-y-2">
    {#each groups as group (group.movementId)}
      {@const openRows = group.rows.filter((row) => row.outstanding > 0.004)}
      {@const allSettled = openRows.length === 0}
      {@const status = groupStatus(group, allSettled)}
      <div class="panel px-3.5 py-2.5">
        <div class="flex items-start gap-2">
          <button
            type="button"
            class="min-w-0 flex-1 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
            onclick={() => openPurchase(group)}
          >
            <span class="flex items-start gap-2">
              <span class="min-w-0 flex-1 text-[14px] leading-snug font-medium break-words">
                {group.description}
              </span>
              <Badge variant="outline" class="shrink-0 text-[9.5px] {status.color}">
                {status.label}
              </Badge>
            </span>
            {#if group.rows.length > 1}
              <span class="mt-1 block text-[11.5px] text-muted-foreground">
                <span class="font-mono tabular-nums">{formatCurrency(group.outstanding)}</span>
                still owed
              </span>
            {/if}
          </button>
          {#if group.rows.length > 1 && openRows.length > 1}
            <Button
              variant="ghost"
              size="icon"
              class="size-8 shrink-0"
              title="Settle all"
              aria-label="Settle all"
              onclick={() => recordSettlements(openRows)}
            >
              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={18} class="size-[18px]" />
            </Button>
          {/if}
        </div>

        <div class="mt-2 space-y-0 border-t border-border pt-2">
          {#each group.rows as row (row.counterparty)}
            {@render debtorLine(row)}
          {/each}
        </div>
      </div>
    {/each}
  </div>
{/snippet}

{#snippet personList(
  people: PersonData[],
  rows: OutstandingMovement[],
  relation: 'receivable' | 'payable',
)}
  {#if !isDesktop.current}
    <div class="list-panel">
      {#each people as person (person.counterparty)}
        <div class="flex items-center gap-2.5 px-3.5 py-2.5">
          <span
            class="grid size-8 shrink-0 place-items-center rounded-[9px] text-[12px] font-semibold {person.allSettled
              ? 'bg-surface-container-high text-muted-foreground'
              : 'bg-secondary-container text-primary'}"
            aria-hidden="true"
          >
            {initialsOf(person.counterparty)}
          </span>
          <button
            type="button"
            class="flex min-w-0 flex-1 items-center gap-2 text-left"
            onclick={() => handleView({ counterparty: person.counterparty })}
          >
            <span class="min-w-0 flex-1">
              <span class="block truncate text-[14px] font-medium">{person.counterparty}</span>
              <span
                class="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] text-muted-foreground"
              >
                {@render personStatus(person)}
                <span>{person.count} purchase{person.count !== 1 ? 's' : ''}</span>
              </span>
            </span>
            <span
              class="shrink-0 font-mono text-[13px] tabular-nums {person.allSettled
                ? 'text-muted-foreground line-through'
                : ''}"
            >
              {formatCurrency(person.allSettled ? person.total : person.outstanding)}
            </span>
          </button>
          {#if person.outstanding > 0.004}
            <Button
              variant="ghost"
              size="icon"
              class="size-9 shrink-0"
              title={`Settle a different amount with ${person.counterparty}`}
              aria-label={`Settle a different amount with ${person.counterparty}`}
              onclick={() => {
                target = targetFor(person, rows)
              }}
            >
              <HugeiconsIcon icon={PercentIcon} size={18} class="size-[18px]" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              class="size-9 shrink-0"
              title={`Settle ${formatCurrency(person.outstanding)} with ${person.counterparty}`}
              aria-label={`Settle ${formatCurrency(person.outstanding)} with ${person.counterparty}`}
              onclick={() => recordSettlements(targetFor(person, rows).rows)}
            >
              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={18} class="size-[18px]" />
            </Button>
          {/if}
        </div>
      {/each}
    </div>
  {:else}
    <DebtPersonTable
      {people}
      {relation}
      onOpenPerson={(counterparty) => handleView({ counterparty })}
      onSettlePerson={(person) => recordSettlements(targetFor(person, rows).rows)}
      onSettleCustomPerson={(person) => {
        target = targetFor(person, rows)
      }}
    />
  {/if}
{/snippet}

{#snippet debtListView(
  data: SectionData,
  rows: OutstandingMovement[],
  relation: 'receivable' | 'payable',
)}
  {#if viewMode === 'person'}
    {@render personList(data.people, rows, relation)}
  {:else if isDesktop.current}
    <DebtPurchaseTable
      groups={data.groups}
      onOpenPurchase={openPurchase}
      onSettleRows={recordSettlements}
      onSettleCustom={(row) => {
        target = { rows: [row] }
      }}
      onUndoSettlement={revokeSettlement}
    />
  {:else}
    {@render purchaseCards(data.groups)}
  {/if}
{/snippet}

{#snippet relationSection(props: {
  title: string
  description: string
  relation: 'receivable' | 'payable'
  openData: SectionData
  settledData: SectionData
})}
  <section class="space-y-3">
    <div>
      <h2 class="text-[16px] leading-tight font-medium tracking-[-0.01em] text-foreground">
        {props.title}
      </h2>
      <p class="mt-0.5 text-[11.5px] text-muted-foreground">{props.description}</p>
    </div>

    {#if props.openData.active.length === 0 && props.settledData.active.length === 0}
      <p class="text-xs text-muted-foreground">
        {#if needle}
          No matching debts.
        {:else if props.relation === 'receivable'}
          Nobody owes you right now.
        {:else}
          You do not owe anyone right now.
        {/if}
      </p>
    {:else}
      {#if props.openData.active.length > 0}
        <div class="space-y-2">
          <p class="px-1 text-[11px] font-medium text-muted-foreground">Open</p>
          {@render debtListView(props.openData, props.openData.active, props.relation)}
        </div>
      {/if}
      {#if props.settledData.active.length > 0}
        <div class="space-y-2">
          <p class="px-1 text-[11px] font-medium text-muted-foreground">Settled</p>
          {@render debtListView(props.settledData, props.settledData.active, props.relation)}
        </div>
      {/if}
    {/if}
  </section>
{/snippet}

{#snippet purchaseViewIcon()}
  <MaterialIcon icon={iconReceipt} size={16} />
{/snippet}

{#snippet personViewIcon()}
  <MaterialIcon icon={iconGroup} size={16} />
{/snippet}

{#snippet debtViewSwitch(extra: string)}
  <SegmentedControl
    aria-label="Debt view"
    class={extra}
    value={viewMode}
    onValueChange={(value) => updateParam('view', value === 'person' ? 'person' : null)}
    options={[
      { value: 'purchase', label: 'By purchase', icon: purchaseViewIcon },
      { value: 'person', label: 'By person', icon: personViewIcon },
    ]}
  />
{/snippet}

<div class="space-y-4">
  <PageHeader title="Debts" description={openSummary}>
    {#snippet actions()}
      {#if isDesktop.current}
        {@render debtViewSwitch('w-auto')}
      {/if}
    {/snippet}
  </PageHeader>

  <div
    class="sticky top-[env(safe-area-inset-top)] z-20 -mx-3 flex flex-wrap items-center gap-2 bg-background px-3 py-1.5 transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none lg:top-[calc(65px+env(safe-area-inset-top))] lg:mx-0 lg:px-0 {scrollVisibility.hidden
      ? '-translate-y-[calc(100%+0.25rem)] pointer-events-none opacity-0'
      : ''}"
  >
    <DebouncedSearchInput
      value={search}
      onCommit={(value) => updateParam('search', value || null)}
      placeholder="Search debts..."
      aria-label="Search debts"
      class="min-w-0 flex-1 sm:w-44 sm:flex-none"
    />
    {#if isDesktop.current}
      <Select
        type="single"
        value={sort}
        onValueChange={(value) => updateParam('sort', value === 'due' ? null : value)}
      >
        <SelectTrigger class="h-9 w-24 text-xs" aria-label="Sort debts">
          {SORT_LABELS[sort]}
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="due">Due</SelectItem>
          <SelectItem value="amount">Amount</SelectItem>
          <SelectItem value="name">Name</SelectItem>
        </SelectContent>
      </Select>
      <FilterGroup
        idPrefix="debt-person"
        label="Person"
        options={allPeople.map((person) => ({ value: person, label: person }))}
        selected={personFilter}
        count={personFilter.length}
        onToggle={(person, on) => toggleListParam('person', personFilter, person, on)}
        wide={false}
      />
      <FilterGroup
        idPrefix="debt-status"
        label="Status"
        options={DEBT_STATUS_OPTIONS}
        selected={statusFilter}
        count={statusFilter.length}
        onToggle={(status, on) => toggleListParam('status', statusFilter, status, on)}
        wide={false}
      />
      {#if hasFilters}
        <button
          type="button"
          class="shrink-0 text-xs font-medium text-muted-foreground hover:text-foreground"
          onclick={clearFilters}
        >
          Clear
        </button>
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
        <MaterialIcon icon={iconFilter} size={20} />
        {#if activeFilterCount > 0}
          <span
            aria-hidden="true"
            class="absolute top-2.5 right-2.5 size-1.5 rounded-full bg-primary"
          ></span>
        {/if}
      </button>
    {/if}
  </div>

  {#if !isDesktop.current}
    {@render debtViewSwitch('w-full sm:max-w-xs')}
  {/if}

  {#if hasAny}
    <div class="panel grid grid-cols-2 px-3.5 py-2.5">
      <div class="flex flex-col gap-0.5 pr-3.5">
        <span class="text-[10.5px] font-medium tracking-[0.045em] text-muted-foreground uppercase"
          >You owe</span
        >
        <span
          class="font-mono text-[16px] leading-tight font-medium tracking-[-0.02em] tabular-nums"
          >{formatCurrency(payableTotal)}</span
        >
      </div>
      <div class="flex flex-col gap-0.5 border-l border-border pl-3.5">
        <span class="text-[10.5px] font-medium tracking-[0.045em] text-muted-foreground uppercase"
          >Owed to you</span
        >
        <span
          class="font-mono text-[16px] leading-tight font-medium tracking-[-0.02em] tabular-nums"
          >{formatCurrency(receivableTotal)}</span
        >
      </div>
    </div>
  {/if}

  {#if !hasAny}
    <EmptyState
      message="No debts yet. Split a purchase or pay with “Someone else” to start one."
      action={{ label: 'Go to Transactions', onClick: () => navigate('/') }}
    />
  {:else}
    <div class={viewMode === 'person' ? 'grid gap-4 lg:grid-cols-2' : 'space-y-4'}>
      {@render relationSection({
        title: 'You owe',
        description: 'Purchases someone else covered for you.',
        relation: 'payable',
        openData: payableOpenData,
        settledData: payableSettledData,
      })}
      {@render relationSection({
        title: 'Owed to you',
        description: 'Purchases you covered for someone else.',
        relation: 'receivable',
        openData: receivableOpenData,
        settledData: receivableSettledData,
      })}
    </div>
  {/if}
</div>

{#if showFilters}
  <Dialog bind:open={showFilters}>
    <DialogContent variant="sheet">
      <DialogHeader>
        <DialogTitle>Filters</DialogTitle>
      </DialogHeader>
      <div class="flex flex-wrap gap-2 py-1">
        <div class="w-full space-y-1.5">
          <p class="text-[10.5px] font-medium tracking-[0.045em] text-muted-foreground uppercase">
            Sort
          </p>
          <Select
            type="single"
            value={sort}
            onValueChange={(value) => updateParam('sort', value === 'due' ? null : value)}
          >
            <SelectTrigger class="h-10 w-full text-[13px] sm:h-9" aria-label="Sort debts">
              {SORT_LABELS[sort]}
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="due">Due</SelectItem>
              <SelectItem value="amount">Amount</SelectItem>
              <SelectItem value="name">Name</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <FilterGroup
          idPrefix="debt-person"
          label="Person"
          options={allPeople.map((person) => ({ value: person, label: person }))}
          selected={personFilter}
          count={personFilter.length}
          onToggle={(person, on) => toggleListParam('person', personFilter, person, on)}
          wide
        />
        <FilterGroup
          idPrefix="debt-status-mobile"
          label="Status"
          options={DEBT_STATUS_OPTIONS}
          selected={statusFilter}
          count={statusFilter.length}
          onToggle={(status, on) => toggleListParam('status', statusFilter, status, on)}
          wide
        />
      </div>
      <Button variant="outline" class="mt-3 w-full" onclick={clearFilters}>
        Clear all filters
      </Button>
    </DialogContent>
  </Dialog>
{/if}

{#if target}
  <SettleDebtDialog
    {target}
    onOpenChange={(open) => {
      if (!open) target = null
    }}
  />
{/if}
