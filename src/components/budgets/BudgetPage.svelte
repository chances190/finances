<script lang="ts">
import iconAdd from '@ktibow/iconset-material-symbols/add'
import { MediaQuery } from 'svelte/reactivity'
import ConfirmDialog from '@/components/common/ConfirmDialog.svelte'
import EmptyState from '@/components/common/EmptyState.svelte'
import HugeiconsIcon from '@/components/common/Icon.svelte'
import MaterialIcon from '@/components/common/MaterialIcon.svelte'
import PageHeader from '@/components/common/PageHeader.svelte'
import CategoriesSettings from '@/components/settings/CategoriesSettings.svelte'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { SegmentedControl } from '@/components/ui/segmented-control'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  addMonths,
  type BudgetRange,
  currentYM,
  groupBudgetsByRange,
  monthRelation,
} from '@/domain/ledger'
import { DESKTOP_QUERY } from '@/lib/breakpoints'
import { categoryColorOf, categoryIconOf } from '@/lib/category-icons'
import { formatCurrency, multiplyCurrency } from '@/lib/currency'
import { formatMonthLabel } from '@/lib/dates'
import { replaceQuery, router } from '@/lib/router.svelte'
import { createScrollVisibility } from '@/lib/scroll.svelte'
import { finance } from '@/lib/stores/finance.svelte'
import BudgetFormDialog from './BudgetFormDialog.svelte'
import { formatPercent } from './budget-form'

const financeState = $derived(finance.state)
const isDesktop = new MediaQuery(DESKTOP_QUERY)
const scrollVisibility = createScrollVisibility()
const searchParams = $derived(new URLSearchParams(router.search))
const planningView = $derived(searchParams.get('view') === 'categories' ? 'categories' : 'budgets')

function setPlanningView(value: string) {
  const next = new URLSearchParams(router.search)
  if (value === 'categories') next.set('view', 'categories')
  else next.delete('view')
  replaceQuery(next)
}

const currentMonth = currentYM()
const currentMonthLabel = formatMonthLabel(currentMonth)
const rangeLabel = (range: BudgetRange) =>
  range.months.length > 1 ? `${range.startMonth} – ${range.endMonth}` : range.startMonth
const relationOf = (range: BudgetRange) =>
  range.months.includes(currentMonth) ? 'current' : monthRelation(range.startMonth)

let showForm = $state(false)
let editingMonth = $state<string | null>(null)
let editingRange = $state<{ startMonth: string; endMonth: string } | null>(null)
let confirmDeleteRange = $state<BudgetRange | null>(null)

const sorted = $derived(
  [...financeState.budgets].sort((a, b) => b.referenceMonth.localeCompare(a.referenceMonth)),
)
const ranges = $derived(groupBudgetsByRange(financeState.budgets).reverse())
const existingBudget = $derived(
  editingMonth
    ? financeState.budgets.find((budget) => budget.referenceMonth === editingMonth)
    : undefined,
)
const editingBudgetRange = $derived.by(() => {
  if (!editingRange) return undefined
  const startMonth = editingRange.startMonth
  return ranges.find((range) => range.startMonth === startMonth)
})
const nextMonth = $derived(sorted.length > 0 ? addMonths(sorted[0].referenceMonth, 1) : currentYM())

function categoryIcon(name: string) {
  return categoryIconOf(financeState.categories, name)
}

function categoryColor(name: string) {
  return categoryColorOf(financeState.categories, name)
}

function openEdit(range: BudgetRange) {
  editingMonth = range.startMonth
  editingRange = { startMonth: range.startMonth, endMonth: range.endMonth }
  showForm = true
}

function investedOf(budget: BudgetRange['budget']): number {
  return multiplyCurrency(budget.plannedIncome, budget.investmentRate)
}

function closeForm() {
  showForm = false
  editingMonth = null
  editingRange = null
}

function openNewBudget() {
  editingMonth = null
  editingRange = null
  showForm = true
}
</script>

{#snippet budgetCard(range: BudgetRange)}
  {@const label = rangeLabel(range)}
  {@const relation = relationOf(range)}
  <button
    type="button"
    onclick={() => openEdit(range)}
    class="panel block w-full px-3 py-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
  >
    <div class="flex items-start gap-2">
      <div class="min-w-0 flex-1">
        <p class="flex min-w-0 items-baseline gap-1.5 text-sm font-medium">
          <span class="truncate">{label}</span>
          {#if range.months.length > 1}
            <span class="shrink-0 text-xs text-muted-foreground">
              ({range.months.length} months)
            </span>
          {/if}
        </p>
      </div>
      {#if relation === 'current'}
        <Badge
          variant="outline"
          class="shrink-0 border-brand/40 bg-brand/10 text-[10px] text-brand"
        >
          Current
        </Badge>
      {:else if relation === 'future'}
        <Badge variant="outline" class="shrink-0 text-[10px] text-muted-foreground">Future</Badge>
      {/if}
    </div>

    <div class="mt-2 space-y-0.5 border-t border-border pt-2">
      <div class="flex items-baseline justify-between gap-2 text-xs">
        <span class="text-muted-foreground">Planned Income</span>
        <span class="font-mono">{formatCurrency(range.budget.plannedIncome)}</span>
      </div>
      <div class="flex items-baseline justify-between gap-2 text-xs">
        <span class="text-muted-foreground">Meal Voucher</span>
        <span class="font-mono">{formatCurrency(range.budget.plannedMealVoucher)}</span>
      </div>
      <div class="flex items-baseline justify-between gap-2 text-xs">
        <span class="text-muted-foreground">Invested</span>
        <span class="font-mono">
          <span class="text-muted-foreground">({formatPercent(range.budget.investmentRate)}%)</span>
          {formatCurrency(investedOf(range.budget))}
        </span>
      </div>
    </div>

    {#if Object.values(range.budget.categoryLimits).some((value) => value > 0)}
      <div class="mt-2 space-y-0.5 border-t border-border pt-2">
        {#each Object.entries(range.budget.categoryLimits)
          .filter(([, value]) => value > 0)
          .sort(([a], [b]) => a.localeCompare(b)) as [category, value] (category)}
          <div class="flex items-center justify-between gap-2 text-xs">
            <span class="flex min-w-0 items-center gap-1.5 text-muted-foreground">
              {#key categoryIcon(category)}
                <span
                  class="category-icon grid size-5 shrink-0 place-items-center rounded-[6px]"
                  style="--category-color: {categoryColor(category)}"
                >
                  <HugeiconsIcon icon={categoryIcon(category)} size={12} class="size-3" />
                </span>
              {/key}
              <span class="truncate">{category}</span>
            </span>
            <span class="font-mono">{formatCurrency(value)}</span>
          </div>
        {/each}
      </div>
    {/if}
  </button>
{/snippet}

<div class="space-y-4">
  {#snippet planningViewSwitch(extra: string)}
    <SegmentedControl
      aria-label="Planning view"
      class={extra}
      value={planningView}
      onValueChange={setPlanningView}
      options={[
        { value: 'budgets', label: 'Budgets' },
        { value: 'categories', label: 'Categories' },
      ]}
    />
  {/snippet}

  <PageHeader title="Planning" description={currentMonthLabel} actionsClass="gap-2">
    {#snippet actions()}
      {#if isDesktop.current}
        {@render planningViewSwitch('w-auto')}
      {/if}
      <Button class="hidden sm:inline-flex" onclick={openNewBudget}> New Budget </Button>
    {/snippet}
  </PageHeader>

  {#if !isDesktop.current}
    {@render planningViewSwitch('w-full sm:max-w-xs')}
  {/if}

  {#if planningView === 'budgets'}
    {#if isDesktop.current}
      <div class="panel overflow-hidden">
        <Table class="table-fixed">
          <TableHeader>
            <TableRow>
              <TableHead class="w-72 pr-4">Period</TableHead>
              <TableHead class="w-40 pl-4 text-right">Planned Income</TableHead>
              <TableHead class="w-40 pl-4 text-right">Meal Voucher</TableHead>
              <TableHead class="w-48 pl-4 text-right">Invested</TableHead>
              <TableHead class="pl-8">Categories</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {#if ranges.length === 0}
              <TableRow>
                <TableCell colspan={5}>
                  <EmptyState
                    variant="cell"
                    message="No budgets yet. Create one to start planning."
                  />
                </TableCell>
              </TableRow>
            {/if}
            {#each ranges as range (range.startMonth)}
              {@const relation = relationOf(range)}
              <TableRow
                class="cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
                tabindex={0}
                onclick={() => openEdit(range)}
                onkeydown={(event) => {
                  if (
                    event.target !== event.currentTarget ||
                    (event.key !== 'Enter' && event.key !== ' ')
                  ) {
                    return
                  }
                  event.preventDefault()
                  openEdit(range)
                }}
              >
                <TableCell class="pr-4 font-medium">
                  {rangeLabel(range)}
                  {#if range.months.length > 1}
                    <span class="ml-2 text-muted-foreground"> ({range.months.length} months) </span>
                  {/if}
                  {#if relation === 'current'}
                    <Badge variant="outline" class="ml-2 border-brand/40 bg-brand/10 text-brand">
                      Current
                    </Badge>
                  {:else if relation === 'future'}
                    <Badge variant="outline" class="ml-2 text-muted-foreground"> Future </Badge>
                  {/if}
                </TableCell>
                <TableCell class="text-right font-mono">
                  {formatCurrency(range.budget.plannedIncome)}
                </TableCell>
                <TableCell class="text-right font-mono">
                  {formatCurrency(range.budget.plannedMealVoucher)}
                </TableCell>
                <TableCell class="text-right font-mono">
                  {formatCurrency(investedOf(range.budget))}
                  <span class="text-muted-foreground">
                    ({formatPercent(range.budget.investmentRate)}%)
                  </span>
                </TableCell>
                <TableCell class="pl-6">
                  <div class="flex flex-wrap gap-1">
                    {#each Object.entries(range.budget.categoryLimits)
                      .filter(([, value]) => value > 0)
                      .sort(([a], [b]) => a.localeCompare(b)) as [category, value] (category)}
                      <span
                        class="category-chip flex items-center gap-1 rounded-[8px] px-2 py-1 text-xs"
                        style="--category-color: {categoryColor(category)}"
                      >
                        {#key categoryIcon(category)}
                          <span
                            class="category-icon grid size-5 shrink-0 place-items-center rounded-[6px]"
                            style="--category-color: {categoryColor(category)}"
                          >
                            <HugeiconsIcon icon={categoryIcon(category)} size={12} class="size-3" />
                          </span>
                        {/key}
                        {category}: {formatCurrency(value)}
                      </span>
                    {/each}
                  </div>
                </TableCell>
              </TableRow>
            {/each}
          </TableBody>
        </Table>
      </div>
    {:else if ranges.length === 0}
      <div class="panel">
        <EmptyState message="No budgets yet. Create one to start planning." />
      </div>
    {:else}
      <div class="space-y-2">
        {#each ranges as range (range.startMonth)}
          {@render budgetCard(range)}
        {/each}
      </div>
    {/if}

    <div
      class="fixed right-4 bottom-[calc(5.625rem+env(safe-area-inset-bottom))] z-30 origin-bottom-right transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none lg:bottom-6 {scrollVisibility.hidden
        ? 'translate-y-4 scale-90 pointer-events-none opacity-0'
        : ''}"
    >
      <button
        type="button"
        aria-label="New budget"
        title="New budget"
        class="fab-accent flex size-[68px] items-center justify-center rounded-[20px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-95"
        onclick={openNewBudget}
      >
        <MaterialIcon icon={iconAdd} size={30} />
      </button>
    </div>
  {:else}
    <CategoriesSettings />
  {/if}
</div>

{#if showForm}
  <BudgetFormDialog
    onOpenChange={(open) => {
      if (!open) closeForm()
    }}
    onDelete={() => {
      if (editingBudgetRange) confirmDeleteRange = editingBudgetRange
    }}
    {editingMonth}
    {editingRange}
    {existingBudget}
    {nextMonth}
  />
{/if}

{#if confirmDeleteRange}
  <ConfirmDialog
    open
    title="Delete Budget"
    message={confirmDeleteRange.months.length > 1
      ? `Delete budget for ${confirmDeleteRange.startMonth} – ${confirmDeleteRange.endMonth}? This will remove the budget for ${confirmDeleteRange.months.length} months.`
      : `Delete budget for ${confirmDeleteRange.startMonth}?`}
    confirmLabel="Delete"
    onConfirm={() => {
      if (confirmDeleteRange) {
        for (const month of confirmDeleteRange.months) {
          finance.dispatch({ type: 'DELETE_BUDGET', payload: month })
        }
        confirmDeleteRange = null
        closeForm()
      }
    }}
    onOpenChange={(open) => {
      if (!open) confirmDeleteRange = null
    }}
  />
{/if}
