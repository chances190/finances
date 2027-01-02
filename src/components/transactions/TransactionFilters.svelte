<script lang="ts">
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select'
import { monthRelation } from '@/domain/calculations'
import FilterGroup from './FilterGroup.svelte'

interface Props {
  filterType: string
  filterMonth: string
  filterCategories: string[]
  filterPayments: string[]
  filterCounterparties: string[]
  months: string[]
  allCategories: string[]
  allPaymentMethods: string[]
  allCounterparties: string[]
  showOtherType: boolean
  showReimbursements: boolean
  showSettlements: boolean
  onToggleReimbursements: () => void
  onToggleSettlements: () => void
  updateParam: (key: string, value: string | string[] | null) => void
  wide?: boolean
}

let {
  filterType,
  filterMonth,
  filterCategories,
  filterPayments,
  filterCounterparties,
  months,
  allCategories,
  allPaymentMethods,
  allCounterparties,
  showOtherType,
  showReimbursements,
  showSettlements,
  onToggleReimbursements,
  onToggleSettlements,
  updateParam,
  wide = false,
}: Props = $props()

const typeOptions = $derived([
  { value: 'Expense', label: 'Expense' },
  { value: 'Income', label: 'Income' },
  ...(showOtherType ? [{ value: 'Other', label: 'Transfers & payments' }] : []),
])
const monthOptions = $derived(months.map((month) => ({ value: month, label: month })))
</script>

{#if wide}
  <FilterGroup
    idPrefix="type-filter"
    label="Type"
    options={typeOptions}
    selected={filterType === 'all' ? [] : [filterType]}
    count={filterType === 'all' ? 0 : 1}
    onToggle={(value, on) => updateParam('type', on ? value : null)}
    {wide}
  />
  <FilterGroup
    idPrefix="month-filter"
    label="Month"
    options={monthOptions}
    selected={filterMonth === 'all' ? [] : [filterMonth]}
    count={filterMonth === 'all' ? 0 : 1}
    onToggle={(value, on) => updateParam('month', on ? value : null)}
    {wide}
  />
{:else}
  <Select type="single" value={filterType} onValueChange={(value) => updateParam('type', value)}>
    <SelectTrigger class="h-9 w-24 text-xs" aria-label="Filter by type">
      {filterType === 'all' ? 'All types' : filterType}
    </SelectTrigger>
    <SelectContent>
      <SelectItem value="all">All types</SelectItem>
      <SelectItem value="Expense">Expense</SelectItem>
      <SelectItem value="Income">Income</SelectItem>
      {#if showOtherType}
        <SelectItem value="Other">Transfers & payments</SelectItem>
      {/if}
    </SelectContent>
  </Select>

  <Select type="single" value={filterMonth} onValueChange={(value) => updateParam('month', value)}>
    <SelectTrigger class="h-9 w-28 text-xs" aria-label="Filter by month">
      {filterMonth === 'all' ? 'All months' : filterMonth}
    </SelectTrigger>
    <SelectContent>
      <SelectItem value="all">All months</SelectItem>
      {#each months as month (month)}
        {@const relation = monthRelation(month)}
        <SelectItem
          value={month}
          class={relation === 'future'
            ? 'text-muted-foreground/60'
            : relation === 'current'
              ? 'text-primary font-medium'
              : ''}
        >
          {month}
        </SelectItem>
      {/each}
    </SelectContent>
  </Select>
{/if}

<FilterGroup
  idPrefix="payment-filter"
  label="Payment"
  options={allPaymentMethods.map((method) => ({ value: method, label: method }))}
  selected={filterPayments}
  count={filterPayments.length}
  onToggle={(method, on) =>
    updateParam(
      'payment',
      on ? [...filterPayments, method] : filterPayments.filter((item) => item !== method),
    )}
  {wide}
/>

<FilterGroup
  idPrefix="cat-filter"
  label="Category"
  options={allCategories.map((category) => ({ value: category, label: category }))}
  selected={filterCategories}
  count={filterCategories.length}
  onToggle={(category, on) =>
    updateParam(
      'category',
      on ? [...filterCategories, category] : filterCategories.filter((item) => item !== category),
    )}
  {wide}
/>

{#if allCounterparties.length > 0}
  <FilterGroup
    idPrefix="person-filter"
    label="Person"
    options={allCounterparties.map((person) => ({ value: person, label: person }))}
    selected={filterCounterparties}
    count={filterCounterparties.length}
    onToggle={(person, on) =>
      updateParam(
        'person',
        on
          ? [...filterCounterparties, person]
          : filterCounterparties.filter((item) => item !== person),
      )}
    {wide}
  />
{/if}

{#if wide}
  <div class="w-full space-y-1.5">
    <p class="text-[10.5px] font-medium tracking-[0.045em] text-muted-foreground uppercase">
      Activity
    </p>
    <div class="flex flex-wrap gap-1.5">
      <button
        type="button"
        aria-pressed={showReimbursements}
        onclick={onToggleReimbursements}
        class={showReimbursements
          ? 'inline-flex h-[34px] items-center rounded-[8px] border-0 bg-secondary-container px-3 text-[12px] font-medium text-on-secondary-container'
          : 'inline-flex h-[34px] items-center rounded-[8px] border-0 bg-surface-container-high px-3 text-[12px] font-medium text-muted-foreground hover:bg-primary/8 hover:text-foreground'}
      >
        Show reimbursements
      </button>
      <button
        type="button"
        aria-pressed={showSettlements}
        onclick={onToggleSettlements}
        class={showSettlements
          ? 'inline-flex h-[34px] items-center rounded-[8px] border-0 bg-secondary-container px-3 text-[12px] font-medium text-on-secondary-container'
          : 'inline-flex h-[34px] items-center rounded-[8px] border-0 bg-surface-container-high px-3 text-[12px] font-medium text-muted-foreground hover:bg-primary/8 hover:text-foreground'}
      >
        Show settlements
      </button>
    </div>
  </div>
{:else}
  <label
    for="show-reimbursements"
    class="flex h-9 shrink-0 cursor-pointer items-center gap-2 text-xs text-muted-foreground"
  >
    <Checkbox
      id="show-reimbursements"
      checked={showReimbursements}
      onCheckedChange={() => onToggleReimbursements()}
    />
    <span>Show reimbursements</span>
  </label>
  <label
    for="show-settlements"
    class="flex h-9 shrink-0 cursor-pointer items-center gap-2 text-xs text-muted-foreground"
  >
    <Checkbox
      id="show-settlements"
      checked={showSettlements}
      onCheckedChange={() => onToggleSettlements()}
    />
    <span>Show settlements</span>
  </label>
{/if}
