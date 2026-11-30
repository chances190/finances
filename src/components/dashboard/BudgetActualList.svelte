<script lang="ts">
import HugeiconsIcon from '@/components/common/Icon.svelte'
import { findCategory } from '@/domain/categories'
import type { Category } from '@/domain/entities'
import { resolveCategoryColor, resolveCategoryIcon } from '@/lib/category-icons'
import { formatCurrency } from '@/lib/currency'

interface Row {
  category: string
  budgeted: number
  actual: number
}

interface Props {
  data: Row[]
  categories?: Category[]
}

let { data, categories = [] }: Props = $props()

const rows = $derived([...data].sort((a, b) => b.actual - a.actual || b.budgeted - a.budgeted))
const scaleMax = $derived(Math.max(1, ...rows.map((row) => Math.max(row.budgeted, row.actual, 0))))

function differenceLabel(value: number): string {
  if (Math.abs(value) < 0.005) return formatCurrency(0)
  return `${value > 0 ? '+' : '−'}${formatCurrency(Math.abs(value))}`
}
</script>

<ul class="divide-y divide-border/60">
  {#each rows as row (row.category)}
    {@const category = findCategory(categories, row.category)}
    {@const icon = resolveCategoryIcon(row.category, category?.icon)}
    {@const color = resolveCategoryColor(row.category, category?.color)}
    {@const over = row.budgeted > 0 && row.actual > row.budgeted + 0.004}
    {@const pct = row.budgeted > 0 ? Math.round((row.actual / row.budgeted) * 100) : null}
    {@const spentWidth = (row.actual / scaleMax) * 100}
    {@const budgetWidth = row.budgeted > 0 ? (row.budgeted / scaleMax) * 100 : 0}
    {@const withinWidth = Math.min(spentWidth, budgetWidth)}
    {@const overWidth = Math.max(0, spentWidth - budgetWidth)}

    <li class="flex items-center gap-3 px-1 py-2.5">
      <span
        class="category-icon grid size-11 shrink-0 place-items-center rounded-full"
        style="--category-color: {color}"
      >
        {#key icon}
          <HugeiconsIcon {icon} size={22} class="size-[22px]" />
        {/key}
      </span>
      <div class="min-w-0 flex-1">
        <div class="flex items-baseline justify-between gap-3">
          <span class="truncate text-sm font-medium">{row.category}</span>
          <span class="shrink-0 font-mono">
            <span class="text-sm font-semibold {over ? 'text-negative' : 'text-foreground'}">
              {formatCurrency(row.actual)}
            </span>
            <span class="ml-1 text-[11px] text-muted-foreground">
              {row.budgeted > 0 ? `/ ${formatCurrency(row.budgeted)}` : '/ —'}
            </span>
          </span>
        </div>
        <div class="relative mt-1.5">
          <div class="h-2.5 overflow-hidden rounded bg-muted">
            {#if row.budgeted > 0}
              <div class="absolute inset-y-0 left-0 bg-brand" style="width: {withinWidth}%"></div>
              {#if overWidth > 0}
                <div
                  class="absolute inset-y-0 bg-negative"
                  style="left: {budgetWidth}%; width: {overWidth}%"
                ></div>
              {/if}
            {:else}
              <div class="absolute inset-y-0 left-0 bg-brand" style="width: {spentWidth}%"></div>
            {/if}
          </div>
          {#if row.budgeted > 0}
            <div
              class="pointer-events-none absolute -top-1 -bottom-1 w-[2px] rounded bg-foreground/80"
              style="left: {budgetWidth}%"
            ></div>
          {/if}
        </div>
        <div
          class="mt-1 flex items-baseline justify-between gap-3 text-[11px] text-muted-foreground"
        >
          {#if row.budgeted > 0}
            <span class="font-mono">{pct}%</span>
            <span class="font-mono {over ? 'text-negative' : ''}">
              {differenceLabel(row.actual - row.budgeted)}
            </span>
          {:else}
            <span>No budget</span>
          {/if}
        </div>
      </div>
    </li>
  {/each}
</ul>
