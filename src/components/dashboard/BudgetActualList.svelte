<script lang="ts">
import HugeiconsIcon from '@/components/common/Icon.svelte'
import { MONEY_EPSILON } from '@/domain/constants'
import type { Category } from '@/domain/entities'
import { categoryColorOf, categoryIconOf } from '@/lib/category-icons'
import { formatCurrency } from '@/lib/currency'
import BudgetProgressBar from './BudgetProgressBar.svelte'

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

<ul class="divide-y divide-border">
  {#each rows as row (row.category)}
    {@const icon = categoryIconOf(categories, row.category)}
    {@const color = categoryColorOf(categories, row.category)}
    {@const over = row.budgeted > 0 && row.actual > row.budgeted + MONEY_EPSILON}
    {@const pct = row.budgeted > 0 ? Math.round((row.actual / row.budgeted) * 100) : null}

    <li class="flex items-center gap-3 px-1 py-2.5">
      <span
        class="category-icon grid size-10 shrink-0 place-items-center rounded-[9px]"
        style="--category-color: {color}"
      >
        {#key icon}
          <HugeiconsIcon {icon} size={20} class="size-5" />
        {/key}
      </span>
      <div class="min-w-0 flex-1">
        <div class="flex items-baseline justify-between gap-3">
          <span class="truncate text-sm font-medium">{row.category}</span>
          <span class="shrink-0 font-mono">
            <span class="text-[13px] font-medium {over ? 'text-negative' : 'text-foreground'}">
              {formatCurrency(row.actual)}
            </span>
            <span class="ml-1 text-[11px] text-muted-foreground">
              {row.budgeted > 0 ? `/ ${formatCurrency(row.budgeted)}` : '/ —'}
            </span>
          </span>
        </div>
        <BudgetProgressBar class="mt-1.5" spent={row.actual} budget={row.budgeted} {scaleMax} />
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
