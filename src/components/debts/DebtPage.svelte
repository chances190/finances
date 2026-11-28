<script lang="ts">
import {
  CheckmarkCircle02Icon,
  FilterIcon,
  PercentIcon,
  UserIcon,
  UserMultipleIcon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/svelte'
import { MediaQuery } from 'svelte/reactivity'
import EmptyState from '@/components/common/EmptyState.svelte'
import SearchInput from '@/components/common/SearchInput.svelte'
import FilterGroup from '@/components/transactions/FilterGroup.svelte'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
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
import { navigate, router } from '@/lib/router.svelte'
import { finance } from '@/lib/stores/finance.svelte'
import { toast } from '@/lib/stores/toast.svelte'
import { toastUndo } from '@/lib/undo-toast'
import { getParamList } from '@/lib/url'
import {
  aggregate,
  BADGE_GREEN,
  DEBT_STATUS_OPTIONS,
  type DebtSort,
  groupByPurchase,
  groupStatus,
  type PersonData,
  type PurchaseGroup,
  type SettleTarget,
  SORT_LABELS,
  settlementHistory,
  sortPeople,
  statusOf,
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
const sheetOverlay = 'sheet-overlay data-open:animate-none data-closed:animate-none'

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

const receivableRows = $derived(
  movementFilter
    ? debts.receivable.filter((row) => row.movementId === movementFilter)
    : debts.receivable,
)
const payableRows = $derived(
  movementFilter ? debts.payable.filter((row) => row.movementId === movementFilter) : debts.payable,
)
const filteredMovement = $derived(movementFilter ? movementsById.get(movementFilter) : undefined)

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
  if (statusFilter.length === 0) return byPerson.filter((row) => row.outstanding > 0.004)
  return byPerson.filter((row) => statusFilter.includes(statusOf(row)))
}

const visibleReceivable = $derived(matchingPurchases(matchesFilters(receivableRows)))
const visiblePayable = $derived(matchingPurchases(matchesFilters(payableRows)))

const allPeople = $derived(
  [...new Set([...debts.receivable, ...debts.payable].map((row) => row.counterparty))].sort(
    (a, b) => a.localeCompare(b),
  ),
)

const hasAny = $derived(debts.receivable.length > 0 || debts.payable.length > 0)

function sectionOf(rows: OutstandingMovement[]): SectionData {
  return {
    active: rows,
    total: rows.reduce((sum, row) => addCurrency(sum, row.outstanding), 0),
    groups: groupByPurchase(rows, sort),
    people: sortPeople(aggregate(rows), sort),
  }
}

const payableData = $derived(sectionOf(visiblePayable))
const receivableData = $derived(sectionOf(visibleReceivable))

function applyParams(next: URLSearchParams) {
  const query = next.toString()
  navigate(query ? `${router.path}?${query}` : router.path, { replace: true })
}

function updateParam(key: string, value: string | string[] | null) {
  const next = new URLSearchParams(router.search)
  if (value === null || value === '' || (Array.isArray(value) && value.length === 0)) {
    next.delete(key)
  } else if (Array.isArray(value)) {
    next.set(key, value.join(','))
  } else {
    next.set(key, value)
  }
  applyParams(next)
}

function toggleListParam(key: string, selected: string[], value: string, on: boolean) {
  updateParam(key, on ? [...selected, value] : selected.filter((item) => item !== value))
}

const activeFilterCount = $derived(personFilter.length + statusFilter.length)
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

function activateOnKey(event: KeyboardEvent, action: () => void) {
  if (event.target !== event.currentTarget) return
  if (event.key !== 'Enter' && event.key !== ' ') return
  event.preventDefault()
  action()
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

{#snippet purchaseIcon()}
  <HugeiconsIcon icon={UserIcon} size={12} class="size-3" />
{/snippet}

{#snippet personIcon()}
  <HugeiconsIcon icon={UserMultipleIcon} size={12} class="size-3" />
{/snippet}

{#snippet personStatus(person: PersonData)}
  {#if person.allSettled}
    <Badge variant="outline" class={BADGE_GREEN}>Paid</Badge>
  {:else if person.anySettled}
    <span title="Partially paid">
      <HugeiconsIcon
        icon={PercentIcon}
        size={16}
        class="size-3.5 text-amber-600 dark:text-amber-400"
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
      <HugeiconsIcon icon={CheckmarkCircle02Icon} size={16} class="size-4 text-positive" />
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

{#snippet debtorInfo(row: OutstandingMovement, open: boolean)}
  <p class="text-xs leading-tight text-muted-foreground {open ? '' : 'line-through'}">
    <span class="font-medium text-foreground">{row.counterparty}</span>:
    <span class="font-mono">{formatCurrency(open ? row.outstanding : row.total)}</span>
  </p>
  {#if settlementHistory(row)}
    <p class="text-[10px] leading-tight text-muted-foreground">{settlementHistory(row)}</p>
  {/if}
{/snippet}

{#snippet debtorLine(row: OutstandingMovement)}
  <div class="flex min-w-0 items-center gap-2">
    <button
      type="button"
      class="flex min-w-0 flex-1 items-center gap-2 text-left"
      onclick={() => handleView({ counterparty: row.counterparty, movementId: row.movementId })}
    >
      <span class="min-w-0 flex-1">
        <span
          class="block truncate text-xs leading-tight text-muted-foreground {row.outstanding > 0.004
            ? ''
            : 'line-through'}"
        >
          <span class="font-medium text-foreground">{row.counterparty}</span>
        </span>
        {#if settlementHistory(row)}
          <span class="block truncate text-[10px] leading-tight text-muted-foreground">
            {settlementHistory(row)}
          </span>
        {/if}
      </span>
      <span class="shrink-0 font-mono text-xs">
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
      <div class="panel px-3 py-2 {allSettled ? 'opacity-60' : ''}">
        <div class="flex items-start gap-2">
          <button
            type="button"
            class="min-w-0 flex-1 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
            onclick={() => openPurchase(group)}
          >
            <span class="flex items-start gap-2">
              <span class="min-w-0 flex-1 break-words text-sm font-medium">
                {group.description}
              </span>
              <Badge variant="outline" class="shrink-0 {status.color}">{status.label}</Badge>
            </span>
            {#if group.rows.length > 1}
              <span class="mt-1 block text-xs text-muted-foreground">
                {formatCurrency(group.outstanding)} still owed
              </span>
            {/if}
          </button>
          {#if group.rows.length > 1 && openRows.length > 1}
            <Button
              variant="ghost"
              size="icon"
              class="size-10 shrink-0"
              title="Settle all"
              aria-label="Settle all"
              onclick={() => recordSettlements(openRows)}
            >
              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={20} class="size-5" />
            </Button>
          {/if}
        </div>

        <div class="mt-2 space-y-0.5 border-t border-border/60 pt-2">
          {#each group.rows as row (row.counterparty)}
            {@render debtorLine(row)}
          {/each}
        </div>
      </div>
    {/each}
  </div>
{/snippet}

{#snippet purchaseTable(groups: PurchaseGroup[])}
  <div class="panel overflow-hidden">
    <Table class="table-fixed">
      <TableHeader>
        <TableRow>
          <TableHead class="w-36">Due</TableHead>
          <TableHead class="w-28 text-right">Amount</TableHead>
          <TableHead>Purchase</TableHead>
          <TableHead>Split</TableHead>
          <TableHead class="w-20 text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {#each groups as group (group.movementId)}
          {@const allSettled = group.rows.every((row) => row.outstanding <= 0.004)}
          {@const status = groupStatus(group, allSettled)}
          {#each group.rows as row, index (row.counterparty)}
            <TableRow
              class="cursor-pointer {allSettled ? 'opacity-60' : ''}"
              tabindex={0}
              onclick={() => openPurchase(group)}
              onkeydown={(event) => activateOnKey(event, () => openPurchase(group))}
            >
              {#if index === 0}
                <TableCell rowspan={group.rows.length} class="align-top">
                  <Badge variant="outline" class={status.color}>{status.label}</Badge>
                </TableCell>
                <TableCell rowspan={group.rows.length} class="text-right align-top font-mono">
                  {formatCurrency(group.outstanding)}
                </TableCell>
                <TableCell rowspan={group.rows.length} class="align-top font-medium">
                  {group.description}
                </TableCell>
              {/if}
              <TableCell class="align-top">
                {@render debtorInfo(row, row.outstanding > 0.004)}
              </TableCell>
              <TableCell
                class="text-right align-top"
                onclick={(event) => {
                  event.stopPropagation()
                }}
              >
                <div class="flex justify-end">
                  {@render debtorControls(row, 'size-7')}
                </div>
              </TableCell>
            </TableRow>
          {/each}
        {/each}
      </TableBody>
    </Table>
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
        <div class="flex items-center gap-2 px-3 py-2">
          <button
            type="button"
            class="flex min-w-0 flex-1 items-center gap-2 text-left"
            onclick={() => handleView({ counterparty: person.counterparty })}
          >
            <span class="min-w-0 flex-1">
              <span class="block truncate text-sm font-medium">{person.counterparty}</span>
              <span
                class="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-muted-foreground"
              >
                {@render personStatus(person)}
                <span>{person.count} purchase{person.count !== 1 ? 's' : ''}</span>
              </span>
            </span>
            <span class="shrink-0 font-mono text-sm">
              {formatCurrency(person.allSettled ? person.total : person.outstanding)}
            </span>
          </button>
          {#if person.outstanding > 0.004}
            <Button
              variant="ghost"
              size="icon"
              class="size-10 shrink-0"
              title={`Settle a different amount with ${person.counterparty}`}
              aria-label={`Settle a different amount with ${person.counterparty}`}
              onclick={() => {
                target = targetFor(person, rows)
              }}
            >
              <HugeiconsIcon icon={PercentIcon} size={20} class="size-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              class="size-10 shrink-0"
              title={`Settle ${formatCurrency(person.outstanding)} with ${person.counterparty}`}
              aria-label={`Settle ${formatCurrency(person.outstanding)} with ${person.counterparty}`}
              onclick={() => recordSettlements(targetFor(person, rows).rows)}
            >
              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={20} class="size-5" />
            </Button>
          {/if}
        </div>
      {/each}
    </div>
  {:else}
    <div class="panel overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Person</TableHead>
            <TableHead class="text-right">
              {relation === 'receivable' ? 'Owed to you' : 'You owe'}
            </TableHead>
            <TableHead class="text-right">Purchases</TableHead>
            <TableHead class="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {#each people as person (person.counterparty)}
            <TableRow
              class="cursor-pointer hover:bg-muted/50"
              tabindex={0}
              onclick={() => handleView({ counterparty: person.counterparty })}
              onkeydown={(event) =>
                activateOnKey(event, () => handleView({ counterparty: person.counterparty }))}
            >
              <TableCell class="font-medium">
                <span class="flex items-center gap-1">
                  <HugeiconsIcon icon={UserIcon} size={12} class="size-3" />
                  {person.counterparty}
                  {@render personStatus(person)}
                </span>
              </TableCell>
              <TableCell class="text-right font-mono">
                {formatCurrency(person.outstanding)}
              </TableCell>
              <TableCell class="text-right text-xs text-muted-foreground">
                {person.count}
              </TableCell>
              <TableCell
                class="text-right"
                onclick={(event) => {
                  event.stopPropagation()
                }}
              >
                {#if person.outstanding > 0.004}
                  <div class="flex justify-end">
                    <Button
                      variant="ghost"
                      size="icon"
                      class="size-8"
                      title={`Settle a different amount with ${person.counterparty}`}
                      aria-label={`Settle a different amount with ${person.counterparty}`}
                      onclick={() => {
                        target = targetFor(person, rows)
                      }}
                    >
                      <HugeiconsIcon icon={PercentIcon} size={16} class="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      class="size-8"
                      title={`Settle ${formatCurrency(person.outstanding)} with ${person.counterparty}`}
                      aria-label={`Settle ${formatCurrency(person.outstanding)} with ${person.counterparty}`}
                      onclick={() => recordSettlements(targetFor(person, rows).rows)}
                    >
                      <HugeiconsIcon icon={CheckmarkCircle02Icon} size={16} class="size-4" />
                    </Button>
                  </div>
                {/if}
              </TableCell>
            </TableRow>
          {/each}
        </TableBody>
      </Table>
    </div>
  {/if}
{/snippet}

{#snippet relationSection(props: {
  title: string
  description: string
  relation: 'receivable' | 'payable'
  data: SectionData
})}
  <section class="space-y-2">
    <div class="flex items-end justify-between gap-2">
      <div>
        <h3 class="text-sm font-semibold text-foreground">{props.title}</h3>
        <p class="text-xs text-muted-foreground">{props.description}</p>
      </div>
      {#if props.data.total > 0.004}
        <p class="text-right">
          <span class="block text-[10px] uppercase tracking-wide text-muted-foreground">
            Outstanding
          </span>
          <span class="font-mono text-sm font-semibold">{formatCurrency(props.data.total)}</span>
        </p>
      {/if}
    </div>

    {#if props.data.active.length === 0}
      <p class="text-xs text-muted-foreground">
        {#if needle}
          No matching debts.
        {:else if props.relation === 'receivable'}
          Nobody owes you right now.
        {:else}
          You do not owe anyone right now.
        {/if}
      </p>
    {:else if viewMode === 'person'}
      {@render personList(props.data.people, props.data.active, props.relation)}
    {:else if isDesktop.current}
      {@render purchaseTable(props.data.groups)}
    {:else}
      {@render purchaseCards(props.data.groups)}
    {/if}
  </section>
{/snippet}

<div class="space-y-4">
  <div class="flex flex-wrap items-center justify-between gap-2">
    <h2 class="text-lg font-semibold text-foreground">Debts</h2>
    <SegmentedControl
      aria-label="Debt view"
      value={viewMode}
      onValueChange={(value) => updateParam('view', value === 'person' ? 'person' : null)}
      options={[
        { value: 'purchase', label: 'By purchase', icon: purchaseIcon },
        { value: 'person', label: 'By person', icon: personIcon },
      ]}
    />
  </div>

  <div class="flex flex-wrap items-center gap-2">
    <SearchInput
      value={search}
      oninput={(event) => updateParam('search', event.currentTarget.value || null)}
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
        <SelectTrigger class="w-24 text-xs" aria-label="Sort debts">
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
          class="shrink-0 text-xs font-semibold text-muted-foreground hover:text-foreground"
          onclick={clearFilters}
        >
          Clear
        </button>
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

  {#if filteredMovement}
    <div class="flex items-center gap-2 text-xs text-muted-foreground">
      <span class="min-w-0 truncate">Showing “{filteredMovement.description}”</span>
      <Button
        variant="ghost"
        size="sm"
        class="h-7 shrink-0 text-xs"
        onclick={() => updateParam('movement', null)}
      >
        Show all
      </Button>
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
        data: payableData,
      })}
      {@render relationSection({
        title: 'Owed to you',
        description: 'Purchases you covered for someone else.',
        relation: 'receivable',
        data: receivableData,
      })}
    </div>
  {/if}
</div>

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
      <div class="flex flex-wrap gap-2 py-1">
        <div class="w-full space-y-1.5">
          <p class="text-xs text-muted-foreground">Sort</p>
          <Select
            type="single"
            value={sort}
            onValueChange={(value) => updateParam('sort', value === 'due' ? null : value)}
          >
            <SelectTrigger class="h-10 w-full text-sm sm:h-8 sm:text-xs" aria-label="Sort debts">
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

{#if target}
  <SettleDebtDialog
    {target}
    onOpenChange={(open) => {
      if (!open) target = null
    }}
  />
{/if}
