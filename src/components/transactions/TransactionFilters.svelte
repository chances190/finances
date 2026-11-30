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
  showBookkeeping: boolean
  onToggleBookkeeping: () => void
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
  showBookkeeping,
  onToggleBookkeeping,
  updateParam,
  wide = false,
}: Props = $props()
</script>

<Select type="single" value={filterType} onValueChange={(value) => updateParam('type', value)}>
  <SelectTrigger
    class={wide ? 'h-10 w-full text-sm sm:h-8 sm:text-xs' : 'h-8 w-24 text-xs'}
    aria-label="Filter by type"
  >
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
  <SelectTrigger
    class={wide ? 'h-10 w-full text-sm sm:h-8 sm:text-xs' : 'h-8 w-28 text-xs'}
    aria-label="Filter by month"
  >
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
    <p class="text-xs text-muted-foreground">Activity</p>
    <div class="flex flex-wrap gap-1.5">
      <button
        type="button"
        aria-pressed={showBookkeeping}
        onclick={onToggleBookkeeping}
        class={showBookkeeping
          ? 'rounded-md border border-primary bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground'
          : 'rounded-md border border-border bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground'}
      >
        Show settlements
      </button>
    </div>
  </div>
{:else}
  <label
    for="show-settlements"
    class="flex h-8 shrink-0 cursor-pointer items-center gap-2 text-xs text-muted-foreground"
  >
    <Checkbox
      id="show-settlements"
      checked={showBookkeeping}
      onCheckedChange={() => onToggleBookkeeping()}
    />
    <span>Show settlements</span>
  </label>
{/if}
