<script lang="ts">
import { aggregate, sortPeople } from '@/components/debts/debt-helpers'
import {
  currentYM,
  daysInMonth,
  incomeByMonth,
  paceByMonth,
  spendingPace,
} from '@/domain/calculations'
import type { Budget } from '@/domain/entities'
import {
  type InstallmentInfo,
  type Movement,
  type OutstandingMovement,
  outstandingMovements,
  type ReimbursementSummary,
} from '@/domain/ledger'
import { formatCurrency } from '@/lib/currency'
import { formatMonthName } from '@/lib/dates'
import MovementDetail from './MovementDetail.svelte'

interface Props {
  movements: Movement[]
  budgets: Budget[]
  selected: Movement | null
  movementsById: Map<string, Movement>
  installmentsById: Map<string, InstallmentInfo>
  debtRowsById: Map<string, OutstandingMovement[]>
  reimbursementsById: Map<string, ReimbursementSummary>
  month: string
  onEdit: (movement: Movement) => void
  onRefund: (movement: Movement) => void
  onDelete: (id: string) => void
  onGoToDebt: (movement: Movement) => void
  onOpenDebt: (counterparty: string) => void
}

let {
  movements,
  budgets,
  selected,
  movementsById,
  installmentsById,
  debtRowsById,
  reimbursementsById,
  month,
  onEdit,
  onRefund,
  onDelete,
  onGoToDebt,
  onOpenDebt,
}: Props = $props()

const monthName = $derived(formatMonthName(month))
const budget = $derived(budgets.find((candidate) => candidate.referenceMonth === month))
const income = $derived(incomeByMonth(movements, month))
const spent = $derived(paceByMonth(movements, month))
const net = $derived(income - spent)
const netTone = $derived(net > 0.004 ? 'is-positive' : net < -0.004 ? 'is-negative' : '')
const netSign = $derived(net > 0.004 ? '+' : net < -0.004 ? '−' : '')
const monthDays = $derived(daysInMonth(month))
const today = new Date()
const todayMonth = currentYM(today)
const currentDay = $derived(
  month < todayMonth ? monthDays : month === todayMonth ? Math.min(today.getDate(), monthDays) : 0,
)
const pace = $derived(spendingPace(movements, budget, currentDay))
const used = $derived(pace.limit > 0 ? Math.min(100, (pace.spentSoFar / pace.limit) * 100) : 0)
const meterScale = $derived(Math.max(pace.limit, pace.spentSoFar, 1))
const budgetPct = $derived((pace.limit / meterScale) * 100)
const spentPct = $derived((pace.spentSoFar / meterScale) * 100)
function openPeople(direction: 'receivable' | 'payable') {
  const rows = outstandingMovements(movements, direction).filter((row) => row.outstanding > 0.004)
  return sortPeople(aggregate(rows), 'due')
}

const receivablePeople = $derived(openPeople('receivable'))
const payablePeople = $derived(openPeople('payable'))
const receivables = $derived(receivablePeople.slice(0, 4))
const payables = $derived(payablePeople.slice(0, 4))
const debtCount = $derived(receivablePeople.length + payablePeople.length)
</script>

<aside class="tx-rail">
  <section class="panel tx-rail-card">
    <div class="tx-rail-head">
      <span class="tx-eyebrow">{monthName}</span>
      <span class="text-[10px] text-muted-foreground">{month}</span>
    </div>

    <div class="tx-rail-net {netTone}">
      {netSign}{formatCurrency(Math.abs(net))}
    </div>
    <p class="text-[11px] text-muted-foreground">Net this month</p>

    <div class="tx-rail-split">
      <div>
        <span>Income</span>
        <strong class="text-positive">{formatCurrency(income)}</strong>
      </div>
      <div>
        <span>Spending</span>
        <strong class="text-negative">{formatCurrency(spent)}</strong>
      </div>
    </div>

    {#if budget && currentDay > 0}
      <div class="tx-rail-pace">
        <div class="relative">
          <div class="h-2.5 overflow-hidden rounded bg-muted">
            <div
              class="absolute inset-y-0 left-0 bg-brand"
              style="width: {Math.min(spentPct, budgetPct)}%"
            ></div>
            {#if spentPct > budgetPct}
              <div
                class="absolute inset-y-0 bg-negative"
                style="left: {budgetPct}%; width: {spentPct - budgetPct}%"
              ></div>
            {/if}
          </div>
          <div
            class="pointer-events-none absolute -top-1 -bottom-1 w-[2px] rounded bg-foreground/80"
            style="left: {budgetPct}%"
          ></div>
        </div>
        <div class="flex items-baseline justify-between gap-2 text-[10px] text-muted-foreground">
          <span class="font-mono">{Math.round(used)}%</span>
          <span>
            {formatCurrency(Math.abs(pace.remainingBudget))}
            {pace.remainingBudget < -0.004 ? 'over' : 'left'}
          </span>
        </div>
      </div>
    {:else if !budget}
      <p class="mt-2 border-t border-border pt-2 text-[10px] text-muted-foreground">
        No budget for this month.
      </p>
    {:else}
      <p class="mt-2 border-t border-border pt-2 text-[10px] text-muted-foreground">
        This month has not started yet.
      </p>
    {/if}
  </section>

  <section class="panel tx-rail-card">
    <div class="tx-rail-head">
      <span class="tx-eyebrow">Selected entry</span>
    </div>
    {#if selected}
      <MovementDetail
        movement={selected}
        {movementsById}
        {installmentsById}
        {debtRowsById}
        {reimbursementsById}
        {onEdit}
        {onRefund}
        {onDelete}
        {onGoToDebt}
      />
    {:else}
      <p class="py-3 text-xs text-muted-foreground">Pick a row above to see its details.</p>
    {/if}
  </section>

  <section class="panel tx-rail-card">
    <div class="tx-rail-head">
      <span class="tx-eyebrow">Open debts</span>
      <span class="text-[10px] text-muted-foreground">{debtCount} people</span>
    </div>

    {#if receivables.length === 0 && payables.length === 0}
      <p class="text-xs text-muted-foreground">Nothing outstanding.</p>
    {:else}
      <div class="tx-rail-debts">
        {#if payables.length > 0}
          <p class="tx-rail-debts-label">You owe</p>
          {#each payables as person (person.counterparty)}
            <button type="button" onclick={() => onOpenDebt(person.counterparty)}>
              <span>{person.counterparty}</span>
              <strong>{formatCurrency(person.outstanding)}</strong>
            </button>
          {/each}
        {/if}
        {#if receivables.length > 0}
          <p class="tx-rail-debts-label">Owed to you</p>
          {#each receivables as person (person.counterparty)}
            <button type="button" onclick={() => onOpenDebt(person.counterparty)}>
              <span>{person.counterparty}</span>
              <strong>{formatCurrency(person.outstanding)}</strong>
            </button>
          {/each}
        {/if}
      </div>
    {/if}
  </section>
</aside>
