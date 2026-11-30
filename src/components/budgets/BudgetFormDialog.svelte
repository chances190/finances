<script lang="ts">
import { Delete02Icon } from '@hugeicons/core-free-icons'
import { untrack } from 'svelte'
import ConfirmDialog from '@/components/common/ConfirmDialog.svelte'
import FieldError from '@/components/common/FieldError.svelte'
import HugeiconsIcon from '@/components/common/Icon.svelte'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { MoneyInput } from '@/components/ui/money-input'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { findCategory } from '@/domain/categories'
import type { Budget } from '@/domain/entities'
import { addMonths } from '@/domain/ledger'
import { resolveCategoryColor, resolveCategoryIcon } from '@/lib/category-icons'
import {
  addCurrency,
  formatCurrency,
  formatPlainCurrency,
  multiplyCurrency,
  parseCurrency,
  parseCurrencyStrict,
} from '@/lib/currency'
import { finance } from '@/lib/stores/finance.svelte'
import {
  type BudgetFormData,
  emptyBudget,
  formFromBudget,
  monthsBetween,
  toBudget,
} from './budget-form'

interface PendingConflict {
  title: string
  message: string
  newMonths: string[]
  toDelete: string[]
  budget: Budget
}

interface Props {
  onOpenChange: (open: boolean) => void
  onDelete: () => void
  editingMonth: string | null
  editingRange: { startMonth: string; endMonth: string } | null
  existingBudget: Budget | undefined
  nextMonth: string
}

let { onOpenChange, onDelete, editingMonth, editingRange, existingBudget, nextMonth }: Props =
  $props()

const initial = untrack(() => ({
  form: existingBudget
    ? formFromBudget(existingBudget, finance.state.categories)
    : emptyBudget(nextMonth, finance.state.categories),
  rangeEnd: editingRange?.endMonth ?? nextMonth,
  isRange: editingRange ? editingRange.endMonth > editingRange.startMonth : false,
}))

let form = $state<BudgetFormData>(initial.form)
let rangeEnd = $state(initial.rangeEnd)
let isRange = $state(initial.isRange)
let pendingConflict = $state<PendingConflict | null>(null)
let touched = $state({ month: false, rangeEnd: false, investmentRate: false })
let confirmDiscard = $state(false)

const draftSignature = (): string => JSON.stringify({ form, rangeEnd, isRange })
const baseline = untrack(draftSignature)
const dirty = $derived(draftSignature() !== baseline)

function requestOpenChange(next: boolean) {
  if (next || !dirty) {
    onOpenChange(next)
    return
  }
  confirmDiscard = true
}

const categoryRows = $derived(Object.keys(form.categoryLimits).sort((a, b) => a.localeCompare(b)))
const draftBudget = $derived(toBudget(form))
const categoryTotal = $derived(
  Object.values(draftBudget.categoryLimits).reduce((sum, value) => addCurrency(sum, value), 0),
)
const plannedTotal = $derived(
  addCurrency(
    multiplyCurrency(draftBudget.plannedIncome, 1 - draftBudget.investmentRate),
    draftBudget.plannedMealVoucher,
  ),
)
const budgetOverage = $derived(Math.max(0, addCurrency(categoryTotal, -plannedTotal)))
const investedAmount = $derived(
  multiplyCurrency(draftBudget.plannedIncome, draftBudget.investmentRate),
)

const monthError = $derived(form.referenceMonth ? null : 'Month is required')
const rangeEndError = $derived(
  !isRange
    ? null
    : !rangeEnd
      ? 'End month is required'
      : rangeEnd <= form.referenceMonth
        ? 'End month must be after the start month'
        : null,
)
const investmentRateValue = $derived(parseCurrencyStrict(form.investmentRate))
const investmentRateError = $derived(
  investmentRateValue === null
    ? 'Enter a percentage'
    : investmentRateValue < 0 || investmentRateValue > 100
      ? 'Enter a value between 0 and 100'
      : null,
)
const emptyError = $derived(
  draftBudget.plannedIncome === 0 &&
    draftBudget.plannedMealVoucher === 0 &&
    Object.values(draftBudget.categoryLimits).every((value) => value === 0)
    ? 'Set at least one limit or income.'
    : null,
)
function categoryIcon(name: string) {
  return resolveCategoryIcon(name, findCategory(finance.state.categories, name)?.icon)
}

function categoryColor(name: string) {
  return resolveCategoryColor(name, findCategory(finance.state.categories, name)?.color)
}

const canSubmit = $derived(!monthError && !rangeEndError && !investmentRateError && !emptyError)

function commitSave(months: string[], toDelete: string[], budget: Budget) {
  for (const month of months) {
    finance.dispatch({ type: 'UPSERT_BUDGET', payload: { ...budget, referenceMonth: month } })
  }
  for (const month of toDelete) {
    finance.dispatch({ type: 'DELETE_BUDGET', payload: month })
  }
  onOpenChange(false)
}

function handleSave() {
  if (!canSubmit) return
  const budget = toBudget(form)
  const newMonths = isRange ? monthsBetween(form.referenceMonth, rangeEnd) : [form.referenceMonth]
  const oldRangeMonths = editingMonth
    ? editingRange
      ? monthsBetween(editingRange.startMonth, editingRange.endMonth)
      : [editingMonth]
    : []
  const removed = oldRangeMonths.filter((month) => !newMonths.includes(month))
  const overwritten = newMonths.filter(
    (month) =>
      finance.state.budgets.some((budget) => budget.referenceMonth === month) &&
      !oldRangeMonths.includes(month),
  )
  const toDelete = [
    ...new Set([
      ...removed,
      ...(editingMonth && !newMonths.includes(editingMonth) ? [editingMonth] : []),
    ]),
  ]

  if (overwritten.length > 0 || toDelete.length > 0) {
    const parts: string[] = []
    if (overwritten.length > 0) {
      parts.push(`overwrite the existing budget for ${overwritten.join(', ')}`)
    }
    if (toDelete.length > 0) {
      parts.push(`remove the budget for ${toDelete.join(', ')}`)
    }
    const title =
      overwritten.length > 0 && toDelete.length > 0
        ? 'Overwrite and remove budgets?'
        : overwritten.length > 0
          ? 'Overwrite budgets?'
          : 'Remove budgets?'
    pendingConflict = {
      title,
      message: `This will ${parts.join(' and ')}.`,
      newMonths,
      toDelete,
      budget,
    }
    return
  }

  commitSave(newMonths, toDelete, budget)
}
</script>

<Dialog open onOpenChange={requestOpenChange}>
  <DialogContent class="form-surface sm:max-h-[calc(100dvh-2rem)] sm:overflow-y-auto lg:max-w-lg">
    <DialogHeader>
      <DialogTitle>
        {#if editingMonth}
          {editingRange && editingRange.endMonth > editingRange.startMonth
            ? `Edit Budget: ${editingRange.startMonth} – ${editingRange.endMonth}`
            : `Edit Budget: ${editingMonth}`}
        {:else}
          New Budget
        {/if}
      </DialogTitle>
    </DialogHeader>

    <div class="space-y-3">
      <div class="space-y-2">
        <Label class="text-xs font-medium">Period</Label>
        <SegmentedControl
          aria-label="Budget period"
          class="w-full"
          value={isRange ? 'range' : 'single'}
          onValueChange={(value) => {
            const next = value === 'range'
            isRange = next
            if (next && rangeEnd <= form.referenceMonth) {
              rangeEnd = addMonths(form.referenceMonth, 1)
            }
          }}
          options={[
            { value: 'single', label: 'Single month' },
            { value: 'range', label: 'Range of months' },
          ]}
        />
        {#if !isRange}
          <div class="space-y-1">
            <Label for="budget-month-from" class="text-xs">Reference Month</Label>
            <Input
              id="budget-month-from"
              type="date"
              value={form.referenceMonth ? `${form.referenceMonth}-01` : ''}
              aria-invalid={touched.month && Boolean(monthError)}
              aria-describedby={touched.month && monthError ? 'budget-month-error' : undefined}
              oninput={(event) => {
                form = { ...form, referenceMonth: event.currentTarget.value.slice(0, 7) }
              }}
              onblur={() => {
                touched.month = true
              }}
            />
            {#if touched.month}
              <FieldError id="budget-month-error" message={monthError} />
            {/if}
          </div>
        {:else}
          <div class="grid grid-cols-2 gap-2">
            <div class="space-y-1">
              <Label for="budget-month-from" class="text-xs">From</Label>
              <Input
                id="budget-month-from"
                type="date"
                value={form.referenceMonth ? `${form.referenceMonth}-01` : ''}
                aria-invalid={touched.month && Boolean(monthError)}
                aria-describedby={touched.month && monthError ? 'budget-month-error' : undefined}
                oninput={(event) => {
                  form = { ...form, referenceMonth: event.currentTarget.value.slice(0, 7) }
                }}
                onblur={() => {
                  touched.month = true
                }}
              />
              {#if touched.month}
                <FieldError id="budget-month-error" message={monthError} />
              {/if}
            </div>
            <div class="space-y-1">
              <Label for="budget-month-to" class="text-xs">To</Label>
              <Input
                id="budget-month-to"
                type="date"
                value={rangeEnd ? `${rangeEnd}-01` : ''}
                min={form.referenceMonth ? `${form.referenceMonth}-01` : undefined}
                aria-invalid={touched.rangeEnd && Boolean(rangeEndError)}
                aria-describedby={touched.rangeEnd && rangeEndError
                  ? 'budget-range-error'
                  : undefined}
                oninput={(event) => {
                  rangeEnd = event.currentTarget.value.slice(0, 7)
                }}
                onblur={() => {
                  touched.rangeEnd = true
                }}
              />
              {#if touched.rangeEnd}
                <FieldError id="budget-range-error" message={rangeEndError} />
              {/if}
            </div>
          </div>
        {/if}
        {#if isRange}
          <div class="text-xs text-muted-foreground">
            {#if rangeEnd > form.referenceMonth}
              <span>
                {editingMonth ? 'Editing' : 'Creating'} budget for
                <span class="font-medium text-foreground">
                  {monthsBetween(form.referenceMonth, rangeEnd).length} months
                </span>
              </span>
            {:else}
              Choose an end month after the start month.
            {/if}
          </div>
        {/if}
      </div>

      <div class="grid grid-cols-2 gap-2">
        <div class="space-y-1">
          <Label for="budget-income" class="text-xs">Planned Income (R$)</Label>
          <MoneyInput
            id="budget-income"
            value={form.plannedIncome}
            onValueChange={(plannedIncome) => {
              form = { ...form, plannedIncome }
            }}
          />
        </div>
        <div class="space-y-1">
          <Label for="budget-mealvoucher" class="text-xs">Meal Voucher (R$)</Label>
          <MoneyInput
            id="budget-mealvoucher"
            value={form.plannedMealVoucher}
            onValueChange={(plannedMealVoucher) => {
              form = { ...form, plannedMealVoucher }
            }}
          />
        </div>
      </div>

      <div class="grid grid-cols-2 gap-2">
        <div class="space-y-1">
          <Label for="budget-investment" class="text-xs">Investments (%)</Label>
          <Input
            id="budget-investment"
            type="text"
            inputmode="decimal"
            value={form.investmentRate}
            aria-invalid={touched.investmentRate && Boolean(investmentRateError)}
            aria-describedby={touched.investmentRate && investmentRateError
              ? 'budget-investment-error'
              : undefined}
            oninput={(event) => {
              form = { ...form, investmentRate: event.currentTarget.value }
            }}
            onblur={() => {
              touched.investmentRate = true
            }}
          />
          {#if touched.investmentRate}
            <FieldError id="budget-investment-error" message={investmentRateError} />
          {/if}
        </div>
        <div class="space-y-1">
          <Label for="budget-invested" class="text-xs">Invested (R$)</Label>
          <MoneyInput
            id="budget-invested"
            value={investedAmount ? formatPlainCurrency(investedAmount) : ''}
            placeholder="0,00"
            disabled={draftBudget.plannedIncome <= 0}
            onValueChange={(value) => {
              const income = draftBudget.plannedIncome
              if (income <= 0) return
              const percent = (parseCurrency(value) / income) * 100
              form = { ...form, investmentRate: String(percent) }
            }}
          />
        </div>
      </div>

      <div>
        <Label class="text-xs font-medium">Category Limits</Label>
        <div class="mt-1 space-y-1.5">
          {#each categoryRows as cat (cat)}
            {@const category = findCategory(finance.state.categories, cat)}
            <div class="flex items-center gap-2">
              <span
                class="category-icon grid size-8 shrink-0 place-items-center rounded-md sm:size-7"
                style="--category-color: {categoryColor(cat)}"
              >
                <HugeiconsIcon icon={categoryIcon(cat)} size={16} class="size-4" />
              </span>
              <span class="min-w-0 flex-1 truncate text-sm">
                {cat}
                {#if category?.removed}
                  <span class="ml-1 text-xs text-muted-foreground">(removed)</span>
                {/if}
              </span>
              <MoneyInput
                placeholder="0"
                aria-label={`${cat} limit`}
                value={form.categoryLimits[cat] ?? ''}
                onValueChange={(limit) => {
                  form = {
                    ...form,
                    categoryLimits: { ...form.categoryLimits, [cat]: limit },
                  }
                }}
                class="w-24 shrink-0 text-right font-mono sm:w-28"
              />
            </div>
          {/each}
        </div>

        {#if budgetOverage > 0}
          <p
            class="mt-2 rounded-lg border border-destructive/30 p-2 text-xs text-destructive"
            role="alert"
          >
            Monthly category limits exceed the amount available to spend (planned income after
            investments + meal voucher) by {formatCurrency(budgetOverage)}.
          </p>
        {/if}
      </div>

      {#if emptyError}
        <FieldError message={emptyError} />
      {/if}

      <DialogFooter>
        {#if editingMonth}
          <Button
            variant="ghost"
            class="mr-auto text-destructive hover:bg-destructive/10 hover:text-destructive"
            onclick={onDelete}
          >
            <HugeiconsIcon icon={Delete02Icon} size={16} /> Delete
          </Button>
        {/if}
        <Button variant="outline" onclick={() => requestOpenChange(false)}>Cancel</Button>
        <Button onclick={handleSave} disabled={!canSubmit}>Save</Button>
      </DialogFooter>
    </div>
  </DialogContent>
</Dialog>

{#if confirmDiscard}
  <ConfirmDialog
    open
    title="Discard changes?"
    message="This budget has unsaved edits. Closing now loses them."
    confirmLabel="Discard"
    destructive
    onConfirm={() => {
      onOpenChange(false)
    }}
    onOpenChange={(open) => {
      if (!open) confirmDiscard = false
    }}
  />
{/if}

{#if pendingConflict}
  <ConfirmDialog
    open
    title={pendingConflict.title}
    message={pendingConflict.message}
    confirmLabel="Continue"
    onConfirm={() => {
      if (pendingConflict) {
        commitSave(pendingConflict.newMonths, pendingConflict.toDelete, pendingConflict.budget)
      }
    }}
    onOpenChange={(open) => {
      if (!open) pendingConflict = null
    }}
  />
{/if}
