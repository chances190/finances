<script lang="ts">
import {
  PiggyBankIcon,
  Restaurant01Icon,
  TrendingDownIcon,
  TrendingUpIcon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/svelte'
import EmptyState from '@/components/common/EmptyState.svelte'
import LazyChart from '@/components/common/LazyChart.svelte'
import StatCard from '@/components/common/StatCard.svelte'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select'
import {
  availableMonths,
  budgetVsActual,
  currentYM,
  daysInMonth,
  expensesByAccount,
  incomeByAccount,
  incomeByMonth,
  monthRelation,
  type PaceStatus,
  paceByMonth,
  spendingPace,
  yearRelation,
} from '@/domain/calculations'
import { type DisplayPaymentMethod, expensesByPaymentMethod } from '@/domain/ledger'
import { formatCurrency } from '@/lib/currency'
import { navigate, router } from '@/lib/router.svelte'
import { finance } from '@/lib/stores/finance.svelte'
import BudgetActualList from './BudgetActualList.svelte'
import CashflowBar from './CashflowBar.svelte'
import ChartLegend from './ChartLegend.svelte'
import ChartView from './ChartView.svelte'
import {
  buildPaceChart,
  buildPaymentPie,
  chartPalette,
  paymentMethodChartColor,
} from './chart-config'
import DashboardViewSwitch from './DashboardViewSwitch.svelte'
import TrendsPage from './TrendsPage.svelte'

const PACE_STATUS: Record<PaceStatus, { label: string; color: string }> = {
  'on-track': { label: 'On track', color: 'text-positive' },
  caution: { label: 'Caution', color: 'text-amber-600 dark:text-amber-400' },
  ahead: { label: 'Ahead of pace', color: 'text-amber-600 dark:text-amber-400' },
  over: { label: 'Over budget', color: 'text-negative' },
}

const financeState = $derived(finance.state)
const palette = $derived(chartPalette())

const months = $derived(availableMonths(financeState.movements))
const monthOptions = $derived(months.length > 0 ? months : [currentYM()])
const nowYM = currentYM()
const defaultMonth = $derived(months.includes(nowYM) ? nowYM : monthOptions[0])

const searchParams = $derived(new URLSearchParams(router.search))

const years = $derived.by(() => {
  const values = new Set<string>()
  for (const movement of financeState.movements) values.add(movement.date.slice(0, 4))
  for (const budget of financeState.budgets) values.add(budget.referenceMonth.slice(0, 4))
  const currentYear = new Date().getFullYear()
  return Array.from(values)
    .filter((year) => Number(year) <= currentYear)
    .sort()
    .reverse()
})
const defaultYear = String(new Date().getFullYear())
const selectedYear = $derived(searchParams.get('year') ?? defaultYear)

const view = $derived(
  router.path === '/yearly' || searchParams.get('view') === 'yearly' ? 'yearly' : 'monthly',
)
const selectedMonth = $derived(searchParams.get('month') ?? defaultMonth)

function setSelectedMonth(month: string) {
  const next = new URLSearchParams(router.search)
  if (month === defaultMonth) next.delete('month')
  else next.set('month', month)
  const query = next.toString()
  navigate(query ? `${router.path}?${query}` : router.path, { replace: true })
}

function setSelectedYear(year: string) {
  const next = new URLSearchParams(router.search)
  if (year === defaultYear) next.delete('year')
  else next.set('year', year)
  const query = next.toString()
  navigate(query ? `${router.path}?${query}` : router.path, { replace: true })
}

const budget = $derived(
  financeState.budgets.find((candidate) => candidate.referenceMonth === selectedMonth),
)

const monthData = $derived.by(() => {
  const income = incomeByMonth(financeState.movements, selectedMonth)
  const expenses = paceByMonth(financeState.movements, selectedMonth)
  const voucherIncome = incomeByAccount(financeState.movements, selectedMonth).voucher ?? 0
  const voucherSpent = expensesByAccount(financeState.movements, selectedMonth).voucher ?? 0
  return {
    income,
    expenses,
    balance: income - expenses,
    mealVoucher: voucherIncome - voucherSpent,
  }
})

const budgetVsActualData = $derived(budgetVsActual(financeState.movements, budget))

const paymentMethodData = $derived.by(() => {
  const grouped = expensesByPaymentMethod(financeState.movements, selectedMonth)
  return Object.entries(grouped)
    .filter(([, value]) => value > 0)
    .map(([method, value]) => ({
      name: method as DisplayPaymentMethod,
      value: value as number,
      color: paymentMethodChartColor(method as DisplayPaymentMethod, palette),
    }))
    .sort((a, b) => b.value - a.value)
})

const today = new Date()
const currentMonth = currentYM(today)
const monthDays = $derived(daysInMonth(selectedMonth || currentMonth))
const currentDay = $derived(
  selectedMonth === currentMonth
    ? Math.min(today.getDate(), monthDays)
    : selectedMonth < currentMonth
      ? monthDays
      : 0,
)

const pace = $derived(spendingPace(financeState.movements, budget, currentDay))
const dailyQuota = $derived(monthDays > 0 ? pace.limit / monthDays : 0)
const dailyAvg = $derived(currentDay > 0 ? pace.spentSoFar / currentDay : 0)

const paceStatus = $derived(PACE_STATUS[pace.status])

const dailyChart = $derived(buildPaceChart(pace.daily, currentDay, palette, 'daily'))
const cumulativeChart = $derived(buildPaceChart(pace.cumulative, currentDay, palette, 'cumulative'))
const paymentPie = $derived(buildPaymentPie(paymentMethodData, palette))
</script>

{#snippet incomeIcon()}
  <HugeiconsIcon icon={TrendingUpIcon} size={12} class="size-3 text-positive" />
{/snippet}

{#snippet expenseIcon()}
  <HugeiconsIcon icon={TrendingDownIcon} size={12} class="size-3 text-negative" />
{/snippet}

{#snippet balanceIcon()}
  <HugeiconsIcon icon={PiggyBankIcon} size={12} class="size-3 text-muted-foreground" />
{/snippet}

{#snippet voucherIcon()}
  <HugeiconsIcon icon={Restaurant01Icon} size={12} class="size-3 text-pink-500" />
{/snippet}

<div class="space-y-4">
  <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
    <h2 class="text-lg font-semibold text-foreground">Dashboard</h2>
    <div class="flex items-center gap-2">
      {#if view === 'monthly'}
        <Select
          type="single"
          value={selectedMonth}
          onValueChange={(value) => {
            if (value) setSelectedMonth(value)
          }}
        >
          <SelectTrigger class="w-32 flex-1 text-xs sm:flex-none" aria-label="Dashboard month">
            {selectedMonth}
          </SelectTrigger>
          <SelectContent>
            {#each monthOptions as month (month)}
              {@const relation = monthRelation(month)}
              <SelectItem
                value={month}
                class={relation === 'future'
                  ? 'text-muted-foreground/60'
                  : relation === 'current'
                    ? 'font-medium text-primary'
                    : ''}
              >
                {month}
              </SelectItem>
            {/each}
          </SelectContent>
        </Select>
      {:else}
        <Select
          type="single"
          value={selectedYear}
          onValueChange={(value) => {
            if (value) setSelectedYear(value)
          }}
        >
          <SelectTrigger class="w-32 flex-1 text-xs sm:flex-none" aria-label="Dashboard year">
            {selectedYear}
          </SelectTrigger>
          <SelectContent>
            {#each years as year (year)}
              {@const relation = yearRelation(year)}
              <SelectItem
                value={year}
                class={relation === 'future'
                  ? 'text-muted-foreground/60'
                  : relation === 'current'
                    ? 'font-medium text-primary'
                    : ''}
              >
                {year}
              </SelectItem>
            {/each}
          </SelectContent>
        </Select>
      {/if}
      <DashboardViewSwitch />
    </div>
  </div>

  {#if view === 'yearly'}
    <TrendsPage year={selectedYear} />
  {:else if financeState.movements.length === 0}
    <EmptyState
      message="No transaction data available."
      action={{ label: 'Go to Transactions', onClick: () => navigate('/') }}
    />
  {:else}
    <div class="grid grid-cols-2 gap-3 md:grid-cols-4">
      <StatCard
        label="Income"
        icon={incomeIcon}
        value={formatCurrency(monthData.income)}
        valueClass="font-mono"
      />
      <StatCard
        label="Spending"
        icon={expenseIcon}
        value={formatCurrency(monthData.expenses)}
        valueClass="font-mono"
      />
      <StatCard
        label="Net Spending"
        icon={balanceIcon}
        value={formatCurrency(monthData.balance)}
        valueClass="font-mono {monthData.balance > 0.004
          ? 'text-positive'
          : monthData.balance < -0.004
            ? 'text-negative'
            : 'text-foreground'}"
      />
      <StatCard
        label="Net Voucher"
        icon={voucherIcon}
        value={formatCurrency(monthData.mealVoucher)}
        valueClass="font-mono {monthData.mealVoucher > 0.004
          ? 'text-positive'
          : monthData.mealVoucher < -0.004
            ? 'text-negative'
            : 'text-foreground'}"
      />
    </div>

    {#if currentDay > 0 && dailyQuota === 0}
      <div class="panel p-4">
        <div class="flex items-center gap-2 text-sm text-muted-foreground">
          <HugeiconsIcon icon={TrendingDownIcon} size={16} class="size-4" />
          <span>
            {budget
              ? 'Add planned income to this budget to see your spending pace.'
              : 'Set a budget to see your spending pace.'}
          </span>
        </div>
      </div>
    {/if}

    {#if currentDay > 0 && dailyQuota > 0}
      <div class="panel space-y-4 p-4">
        <div class="flex items-center justify-between">
          <h3 class="flex items-center gap-2 text-sm font-semibold">
            <HugeiconsIcon icon={TrendingDownIcon} size={16} class="size-4" />
            Spending Pace
          </h3>
          <Badge variant="outline" class={paceStatus.color}>{paceStatus.label}</Badge>
        </div>

        <div>
          <p
            class="font-mono text-2xl font-bold {pace.remainingBudget < 0
              ? 'text-negative'
              : 'text-foreground'}"
          >
            {formatCurrency(pace.remainingBudget)}
          </p>
          <p class="text-xs text-muted-foreground">Remaining budget</p>
        </div>

        <div class="grid grid-cols-2 gap-2">
          <div>
            <p class="font-mono text-base text-primary">
              {formatCurrency(pace.suggestionPerDay)}
            </p>
            <p class="text-xs text-muted-foreground">Recommended per day</p>
          </div>
          <div>
            <p class="font-mono text-base text-foreground">{formatCurrency(dailyAvg)}</p>
            <p class="text-xs text-muted-foreground">Average per day</p>
          </div>
        </div>

        <div class="space-y-1">
          <CashflowBar
            spent={pace.spentSoFar}
            spendable={pace.limit}
            total={pace.totalSalary}
            {currentDay}
            {monthDays}
          />
          <div
            class="flex items-baseline justify-between gap-2 font-mono text-xs text-muted-foreground"
          >
            <span>
              <span class="text-foreground">{formatCurrency(pace.spentSoFar)}</span>
              /
              <span class="text-foreground">{formatCurrency(pace.limit)}</span>
            </span>
            <span>{currentDay}/{monthDays} days</span>
          </div>
        </div>

        <div>
          <h4 class="mb-1 text-xs font-medium text-muted-foreground">Daily Spending</h4>
          <ChartLegend
            class="mb-2"
            items={[
              { label: 'Actual', color: palette.series.actual },
              { label: 'Daily quota', color: palette.series.primary, dashed: true },
              { label: 'Trend', color: palette.series.projection },
            ]}
          />
          <LazyChart class="h-56">
            <ChartView type="bar" data={dailyChart.data} options={dailyChart.options} />
          </LazyChart>
        </div>

        <div>
          <h4 class="mb-1 text-xs font-medium text-muted-foreground">Cumulative Spending</h4>
          <ChartLegend
            class="mb-2"
            items={[
              { label: 'Actual', color: palette.series.actual },
              { label: 'Daily quota', color: palette.series.primary, dashed: true },
              { label: 'Projection', color: palette.series.projection, dotted: true },
            ]}
          />
          <LazyChart class="h-56">
            <ChartView type="bar" data={cumulativeChart.data} options={cumulativeChart.options} />
          </LazyChart>
        </div>
      </div>
    {/if}

    <div class="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <div class="panel space-y-3 p-4 lg:col-span-2">
        <h3 class="text-sm font-semibold">Budget vs Actual</h3>
        {#if budgetVsActualData.length === 0}
          <div class="flex h-48 items-center justify-center text-xs text-muted-foreground">
            No budget set for this month.
          </div>
        {:else}
          <BudgetActualList data={budgetVsActualData} categories={financeState.categories} />
        {/if}
      </div>

      <div class="panel space-y-3 p-4">
        <h3 class="text-sm font-semibold">Spending by Payment Method</h3>
        {#if paymentMethodData.length === 0}
          <div class="flex h-48 items-center justify-center text-xs text-muted-foreground">
            No spending this month.
          </div>
        {:else}
          <div class="flex flex-col items-center">
            <LazyChart class="h-48 w-full">
              <ChartView type="pie" data={paymentPie.data} options={paymentPie.options} />
            </LazyChart>
            <div class="mt-2 flex flex-wrap justify-center gap-3">
              {#each paymentMethodData as entry (entry.name)}
                <div class="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span
                    class="inline-block size-2.5 rounded-full"
                    style="background: {entry.color}"
                  ></span>
                  {entry.name}: <span class="font-mono">{formatCurrency(entry.value)}</span>
                </div>
              {/each}
            </div>
          </div>
        {/if}
      </div>
    </div>
  {/if}
</div>
