<script lang="ts">
import {
  ArrowDown01Icon,
  ArrowUp01Icon,
  PiggyBankIcon,
  TrendingUpIcon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/svelte'
import EmptyState from '@/components/common/EmptyState.svelte'
import LazyChart from '@/components/common/LazyChart.svelte'
import StatCard from '@/components/common/StatCard.svelte'
import {
  budgetVsActualYear,
  categoryTimeSeries,
  futureCommitments,
  yearSummary,
} from '@/domain/calculations'
import { formatCurrency } from '@/lib/currency'
import { navigate } from '@/lib/router.svelte'
import { finance } from '@/lib/stores/finance.svelte'
import BudgetActualList from './BudgetActualList.svelte'
import ChartLegend from './ChartLegend.svelte'
import ChartView from './ChartView.svelte'
import {
  buildCategoryTrends,
  buildCommitmentsChart,
  buildMonthlyChart,
  chartPalette,
} from './chart-config'

interface Props {
  year: string
}

let { year }: Props = $props()

const financeState = $derived(finance.state)
const palette = $derived(chartPalette())

const yearData = $derived(yearSummary(financeState.movements, Number(year)))

const timeSeriesMonths = $derived.by(() => {
  const yearNumber = Number(year)
  const elapsed = yearNumber === new Date().getFullYear() ? new Date().getMonth() + 1 : 12
  return Array.from(
    { length: elapsed },
    (_, index) => `${yearNumber}-${String(index + 1).padStart(2, '0')}`,
  )
})

const timeSeriesData = $derived(
  categoryTimeSeries(financeState.movements, timeSeriesMonths) as {
    month: string
    [category: string]: number | string
  }[],
)

const isCurrentYear = $derived(Number(year) === new Date().getFullYear())
const commitmentsData = $derived(futureCommitments(financeState.movements, 12))

const commitmentsMax = $derived.by(() => {
  const sorted = [...financeState.budgets].sort((a, b) =>
    b.referenceMonth.localeCompare(a.referenceMonth),
  )
  const latest = sorted[0]
  if (!latest) return 0
  const categoryTotal = Object.values(latest.categoryLimits).reduce((sum, value) => sum + value, 0)
  return categoryTotal + latest.plannedMealVoucher
})

const yearlyBudgetVsActual = $derived(
  budgetVsActualYear(financeState.movements, financeState.budgets, Number(year)),
)

const topCategories = $derived.by(() => {
  const totals = new Map<string, number>()
  for (const entry of timeSeriesData) {
    for (const [category, value] of Object.entries(entry)) {
      if (category === 'month') continue
      totals.set(category, (totals.get(category) ?? 0) + Number(value))
    }
  }
  return [...totals]
    .filter(([, total]) => total > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([category]) => category)
})

const monthlyChart = $derived(buildMonthlyChart(yearData.months, palette))
const categoryChart = $derived(buildCategoryTrends(timeSeriesData, topCategories, palette))
const commitmentsChart = $derived(buildCommitmentsChart(commitmentsData, commitmentsMax, palette))
</script>

{#snippet incomeIcon()}
  <HugeiconsIcon icon={ArrowUp01Icon} size={12} class="size-3 text-positive" />
{/snippet}

{#snippet spendingIcon()}
  <HugeiconsIcon icon={ArrowDown01Icon} size={12} class="size-3 text-negative" />
{/snippet}

{#snippet balanceIcon()}
  <HugeiconsIcon icon={PiggyBankIcon} size={12} class="size-3 text-muted-foreground" />
{/snippet}

{#snippet savingsIcon()}
  <HugeiconsIcon icon={TrendingUpIcon} size={12} class="size-3 text-cyan-500" />
{/snippet}

{#if financeState.movements.length === 0 && financeState.budgets.length === 0}
  <EmptyState
    message="No data available."
    action={{ label: 'Go to Transactions', onClick: () => navigate('/') }}
  />
{:else}
  <div class="space-y-4">
    <div class="grid grid-cols-2 gap-3 md:grid-cols-4">
      <StatCard
        label="Total Income"
        icon={incomeIcon}
        value={formatCurrency(yearData.totalIncome)}
        valueClass="font-mono"
      />
      <StatCard
        label="Total Spending"
        icon={spendingIcon}
        value={formatCurrency(yearData.totalExpenses)}
        valueClass="font-mono"
      />
      <StatCard
        label="Income − spending"
        icon={balanceIcon}
        value={formatCurrency(yearData.totalBalance)}
        valueClass="font-mono {yearData.totalBalance > 0.004
          ? 'text-positive'
          : yearData.totalBalance < -0.004
            ? 'text-negative'
            : 'text-foreground'}"
      />
      <StatCard
        label="Savings Rate"
        icon={savingsIcon}
        value={yearData.totalIncome > 0
          ? `${((yearData.totalBalance / yearData.totalIncome) * 100).toFixed(1)}%`
          : '—'}
      />
    </div>

    <div class="panel space-y-3 p-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="text-sm font-semibold">Monthly Income vs Spending</h3>
        <ChartLegend
          items={[
            { label: 'Income', color: palette.series.income },
            { label: 'Spending', color: palette.series.expense },
          ]}
        />
      </div>
      <LazyChart class="h-64">
        <ChartView type="bar" data={monthlyChart.data} options={monthlyChart.options} />
      </LazyChart>
    </div>

    {#if isCurrentYear}
      <div class="panel space-y-3 p-4">
        <h3 class="text-sm font-semibold">Upcoming Spending</h3>
        {#if commitmentsData.length === 0}
          <div class="flex h-48 items-center justify-center text-xs text-muted-foreground">
            No upcoming spending.
          </div>
        {:else}
          <LazyChart class="h-64">
            <ChartView type="bar" data={commitmentsChart.data} options={commitmentsChart.options} />
          </LazyChart>
        {/if}
      </div>
    {/if}

    <div class="panel space-y-3 p-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="text-sm font-semibold">Category Trends</h3>
        {#if topCategories.length > 0}
          <ChartLegend
            items={topCategories.map((category, index) => ({
              label: category,
              color: palette.categories[index % palette.categories.length],
            }))}
          />
        {/if}
      </div>
      {#if timeSeriesData.length === 0 || topCategories.length === 0}
        <div class="flex h-48 items-center justify-center text-xs text-muted-foreground">
          Not enough data.
        </div>
      {:else}
        <LazyChart class="h-64">
          <ChartView type="line" data={categoryChart.data} options={categoryChart.options} />
        </LazyChart>
      {/if}
    </div>

    <div class="panel space-y-3 p-4">
      <h3 class="text-sm font-semibold">Year Budget vs Actual</h3>
      {#if yearlyBudgetVsActual.length === 0}
        <div class="flex h-48 items-center justify-center text-xs text-muted-foreground">
          No budgets set for this year.
        </div>
      {:else}
        <div class="max-h-80 overflow-y-auto pr-1">
          <BudgetActualList data={yearlyBudgetVsActual} categories={financeState.categories} />
        </div>
      {/if}
    </div>
  </div>
{/if}
