<script lang="ts">
import {
  PiggyBankIcon,
  Restaurant01Icon,
  TrendingDownIcon,
  TrendingUpIcon,
} from '@hugeicons/core-free-icons'
import { MediaQuery } from 'svelte/reactivity'
import EmptyState from '@/components/common/EmptyState.svelte'
import HugeiconsIcon from '@/components/common/Icon.svelte'
import LazyChart from '@/components/common/LazyChart.svelte'
import PageHeader from '@/components/common/PageHeader.svelte'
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
import { DESKTOP_QUERY } from '@/lib/breakpoints'
import { formatCurrency } from '@/lib/currency'
import { formatMonthLabel } from '@/lib/dates'
import { navigate, replaceQuery, router } from '@/lib/router.svelte'
import { finance } from '@/lib/stores/finance.svelte'
import { ledgerSettings } from '@/lib/stores/ledger-settings.svelte'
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
  caution: { label: 'Caution', color: 'text-tertiary' },
  ahead: { label: 'Ahead of pace', color: 'text-tertiary' },
  over: { label: 'Over budget', color: 'text-negative' },
}

const financeState = $derived(finance.state)
const cardCycleDay = $derived(ledgerSettings.cardCycleDay)
const isDesktop = new MediaQuery(DESKTOP_QUERY)
const palette = $derived(chartPalette())

const months = $derived(availableMonths(financeState.movements, cardCycleDay))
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
const selectedMonthLabel = $derived(formatMonthLabel(selectedMonth))

function setSelectedMonth(month: string) {
  const next = new URLSearchParams(router.search)
  if (month === defaultMonth) next.delete('month')
  else next.set('month', month)
  replaceQuery(next)
}

function setSelectedYear(year: string) {
  const next = new URLSearchParams(router.search)
  if (year === defaultYear) next.delete('year')
  else next.set('year', year)
  replaceQuery(next)
}

const budget = $derived(
  financeState.budgets.find((candidate) => candidate.referenceMonth === selectedMonth),
)

const monthData = $derived.by(() => {
  const income = incomeByMonth(financeState.movements, selectedMonth, cardCycleDay)
  const expenses = paceByMonth(financeState.movements, selectedMonth, cardCycleDay)
  const voucherIncome =
    incomeByAccount(financeState.movements, selectedMonth, cardCycleDay).voucher ?? 0
  const voucherSpent =
    expensesByAccount(financeState.movements, selectedMonth, cardCycleDay).voucher ?? 0
  return {
    income,
    expenses,
    balance: income - expenses,
    mealVoucher: voucherIncome - voucherSpent,
  }
})

const budgetVsActualData = $derived(budgetVsActual(financeState.movements, budget, cardCycleDay))

const paymentMethodData = $derived.by(() => {
  const grouped = expensesByPaymentMethod(financeState.movements, selectedMonth, cardCycleDay)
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

const pace = $derived(spendingPace(financeState.movements, budget, currentDay, cardCycleDay))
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

{#snippet paceChart(props: {
  title: string
  label: string
  chart: ReturnType<typeof buildPaceChart>
  items: { label: string; color: string; dashed?: boolean; dotted?: boolean }[]
})}
  <div>
    <h3 class="mb-1 text-xs font-medium text-muted-foreground">{props.title}</h3>
    <ChartLegend class="mb-2" items={props.items} />
    <LazyChart class="h-56">
      <ChartView
        type="bar"
        data={props.chart.data}
        options={props.chart.options}
        label={props.label}
      />
    </LazyChart>
  </div>
{/snippet}

<div class="space-y-4">
  {#snippet periodControls(compact: boolean)}
    <DashboardViewSwitch class={compact ? 'w-auto' : 'w-full sm:max-w-xs'} />
    {#if view === 'monthly'}
      <Select
        type="single"
        value={selectedMonth}
        onValueChange={(value) => {
          if (value) setSelectedMonth(value)
        }}
      >
        <SelectTrigger
          class={compact ? 'h-9 w-36 text-[13px]' : 'h-10 w-full text-[13px]'}
          aria-label="Dashboard month"
        >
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
        <SelectTrigger
          class={compact ? 'h-9 w-36 text-[13px]' : 'h-10 w-full text-[13px]'}
          aria-label="Dashboard year"
        >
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
  {/snippet}

  <PageHeader
    title="Dashboard"
    description={view === 'yearly' ? selectedYear : selectedMonthLabel}
    actionsClass="gap-2"
  >
    {#snippet actions()}
      {#if isDesktop.current}
        {@render periodControls(true)}
      {/if}
    {/snippet}
  </PageHeader>

  {#if !isDesktop.current}
    <div class="grid gap-2 sm:flex sm:flex-wrap sm:items-center">
      {@render periodControls(false)}
    </div>
  {/if}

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
          <h2 class="flex items-center gap-2 text-[15px] font-medium tracking-[-0.01em]">
            <HugeiconsIcon icon={TrendingDownIcon} size={16} class="size-4" />
            Spending Pace
          </h2>
          <Badge variant="outline" class={paceStatus.color}>{paceStatus.label}</Badge>
        </div>

        <div>
          <p
            class="font-mono text-[28px] font-medium tracking-[-0.02em] tabular-nums {pace.remainingBudget <
            0
              ? 'text-negative'
              : 'text-foreground'}"
          >
            {formatCurrency(pace.remainingBudget)}
          </p>
          <p class="text-xs text-muted-foreground">Remaining budget</p>
        </div>

        <div class="flex flex-wrap items-start gap-x-10 gap-y-3">
          <div>
            <p class="font-mono text-[14.5px] font-medium tabular-nums text-primary">
              {formatCurrency(pace.suggestionPerDay)}
            </p>
            <p class="text-[11.5px] text-muted-foreground">Recommended per day</p>
          </div>
          <div class="border-l border-border pl-10">
            <p class="font-mono text-[14.5px] font-medium tabular-nums text-foreground">
              {formatCurrency(dailyAvg)}
            </p>
            <p class="text-[11.5px] text-muted-foreground">Average per day</p>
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

        {@render paceChart({
          title: 'Daily Spending',
          label: 'Daily spending chart',
          chart: dailyChart,
          items: [
            { label: 'Actual', color: palette.series.actual },
            { label: 'Daily quota', color: palette.series.primary, dashed: true },
            { label: 'Trend', color: palette.series.projection },
          ],
        })}

        {@render paceChart({
          title: 'Cumulative Spending',
          label: 'Cumulative spending chart',
          chart: cumulativeChart,
          items: [
            { label: 'Actual', color: palette.series.actual },
            { label: 'Daily quota', color: palette.series.primary, dashed: true },
            { label: 'Projection', color: palette.series.projection, dotted: true },
          ],
        })}
      </div>
    {/if}

    <div class="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <div class="panel space-y-3 p-4 lg:col-span-2">
        <h2 class="text-[15px] font-medium tracking-[-0.01em]">Budget vs Actual</h2>
        {#if budgetVsActualData.length === 0}
          <EmptyState variant="cell" message="No budget set for this month." />
        {:else}
          <BudgetActualList data={budgetVsActualData} categories={financeState.categories} />
        {/if}
      </div>

      <div class="panel space-y-3 p-4">
        <h2 class="text-[15px] font-medium tracking-[-0.01em]">Spending by Payment Method</h2>
        {#if paymentMethodData.length === 0}
          <EmptyState variant="cell" message="No spending this month." />
        {:else}
          <div class="flex flex-col items-center">
            <LazyChart class="h-48 w-full">
              <ChartView
                type="pie"
                data={paymentPie.data}
                options={paymentPie.options}
                label="Spending by payment method chart"
              />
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
