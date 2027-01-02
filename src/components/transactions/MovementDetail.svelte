<script lang="ts">
import iconCheckCircle from '@ktibow/iconset-material-symbols/check-circle'
import iconDelete from '@ktibow/iconset-material-symbols/delete'
import iconEdit from '@ktibow/iconset-material-symbols/edit'
import iconGroup from '@ktibow/iconset-material-symbols/group'
import MaterialIcon from '@/components/common/MaterialIcon.svelte'
import {
  amountClass,
  amountOf,
  detailOf,
  kindLabelOf,
  paymentLabelOf,
} from '@/components/transactions/movement-display'
import { Badge } from '@/components/ui/badge'
import {
  categoryOf,
  grossPurchaseAmount,
  type Movement,
  monthRelation,
  movementMonth,
  refundAmount,
} from '@/domain/ledger'
import type { LedgerIndex } from '@/domain/ledger-indexes'
import { formatCurrency } from '@/lib/currency'
import { formatFullDate, formatMonthLabel } from '@/lib/dates'
import { ledgerSettings } from '@/lib/stores/ledger-settings.svelte'

interface Props {
  movement: Movement
  index: LedgerIndex
  onEdit: (movement: Movement) => void
  onRefund: (movement: Movement) => void
  onDelete: (id: string) => void
  onGoToDebt: (movement: Movement) => void
}

let { movement, index, onEdit, onRefund, onDelete, onGoToDebt }: Props = $props()

const category = $derived(categoryOf(movement))
const installment = $derived(index.installmentsById.get(movement.id) ?? null)
const debtRows = $derived(index.rowsById.get(movement.id) ?? [])
const reimbursement = $derived(
  movement.kind === 'purchase' ? (index.reimbursementsById.get(movement.id) ?? null) : null,
)
const detail = $derived(detailOf(movement, debtRows))
const counterparties = $derived([
  ...new Set(
    movement.postings.flatMap((posting) => (posting.counterparty ? [posting.counterparty] : [])),
  ),
])
const canEdit = $derived(movement.kind === 'purchase' || movement.kind === 'income')
const refundable = $derived(reimbursement?.remaining ?? 0)
const purchase = $derived.by(() => {
  if (movement.kind !== 'refund') return null
  for (const id of movement.links ?? []) {
    const candidate = index.movementsById.get(id)
    if (candidate?.kind === 'purchase') return candidate
  }
  return null
})
const hasDebt = $derived(
  movement.kind === 'purchase' &&
    movement.postings.some(
      (posting) => posting.account === 'receivable' || posting.account === 'payable',
    ),
)
const amount = $derived(
  movement.kind === 'purchase' ? grossPurchaseAmount(movement) : amountOf(movement),
)
const isFuture = $derived(
  monthRelation(movementMonth(movement, ledgerSettings.cardCycleDay)) === 'future',
)
</script>

<div class={isFuture ? 'opacity-70' : undefined}>
  <div class="tx-entry-detail-head">
    <div class="min-w-0">
      <div class="tx-entry-detail-amount {amountClass(movement)}">
        {movement.kind === 'income' ? '+' : ''}{formatCurrency(amount)}
      </div>
      <p class="mt-1 text-[19px] leading-tight font-medium tracking-[-0.015em]">
        {movement.description}
      </p>
    </div>
    {#if kindLabelOf(movement)}
      <Badge variant="outline" class="shrink-0 text-[9.5px]">{kindLabelOf(movement)}</Badge>
    {/if}
    {#if reimbursement && reimbursement.status !== 'none'}
      <Badge variant="outline" class="shrink-0 text-[9.5px]">
        {reimbursement.status === 'full' ? 'Reimbursed' : 'Partially reimbursed'}
      </Badge>
    {/if}
  </div>

  <div class="tx-entry-kv">
    <div><span>Date</span><strong>{formatFullDate(movement.date)}</strong></div>
    <div>
      <span>Counts in</span>
      <strong>
        {formatMonthLabel(movementMonth(movement, ledgerSettings.cardCycleDay))}{movement.month
          ? '(manual)'
          : ''}
      </strong>
    </div>
    <div><span>Payment</span><strong>{paymentLabelOf(movement)}</strong></div>
    <div><span>Category</span><strong>{category ?? '—'}</strong></div>
    {#if installment}
      <div>
        <span>Installment</span>
        <strong>{installment.index + 1} of {installment.total}</strong>
      </div>
    {/if}
    {#if counterparties.length > 0 && debtRows.length === 0}
      <div><span>Person</span><strong>{counterparties.join(', ')}</strong></div>
    {/if}
    {#if purchase}
      <div><span>Purchase</span><strong>{purchase.description}</strong></div>
    {/if}
  </div>

  {#if debtRows.length > 0}
    <div class="tx-detail-card">
      <span class="tx-eyebrow">Split</span>
      <div class="mt-1.5 space-y-1.5 text-xs">
        {#each debtRows as row (row.counterparty + row.direction)}
          <div class="flex items-baseline justify-between gap-3">
            <span class="min-w-0 truncate text-muted-foreground">
              {row.direction === 'receivable'
                ? `${row.counterparty} owes you`
                : `You owe ${row.counterparty}`}
              {#if row.outstanding <= 0.004}
                <span class="text-muted-foreground/70">(settled)</span>
              {/if}
            </span>
            <strong class="shrink-0 font-mono font-medium tabular-nums">
              {#if row.outstanding <= 0.004}
                {formatCurrency(row.total)}
              {:else if row.settled > 0.004}
                {formatCurrency(row.outstanding)} left
              {:else}
                {formatCurrency(row.total)}
              {/if}
            </strong>
          </div>
        {/each}
      </div>
    </div>
  {/if}

  {#if reimbursement && reimbursement.refunds.length > 0}
    <div class="tx-detail-card">
      <div class="flex items-baseline justify-between gap-3">
        <span class="tx-eyebrow">Reimbursed</span>
        <span class="font-mono text-xs text-muted-foreground tabular-nums">
          {formatCurrency(reimbursement.reimbursed)} of {formatCurrency(reimbursement.total)}
        </span>
      </div>
      <div class="mt-1.5 space-y-1.5 text-xs">
        {#each reimbursement.refunds as refund (refund.id)}
          <div class="flex items-baseline justify-between gap-3">
            <span class="min-w-0 truncate text-muted-foreground">
              {formatFullDate(refund.date)} · {paymentLabelOf(refund)}
            </span>
            <strong class="shrink-0 font-mono font-medium tabular-nums"
              >{formatCurrency(refundAmount(refund))}</strong
            >
          </div>
        {/each}
      </div>
    </div>
  {/if}

  {#if detail && debtRows.length === 0}
    <p class="tx-entry-detail-note">{detail}</p>
  {/if}

  <div class="panel mt-3.5 flex flex-col divide-y divide-border overflow-hidden">
    {#if canEdit}
      <button
        type="button"
        class="flex min-h-[52px] w-full items-center gap-2.5 px-3.5 text-left text-[14px] font-medium transition-colors hover:bg-primary/8"
        onclick={() => onEdit(movement)}
      >
        <MaterialIcon icon={iconEdit} size={20} class="text-muted-foreground" />
        <span>Edit entry</span>
      </button>
    {/if}
    {#if refundable > 0.004}
      <button
        type="button"
        class="flex min-h-[52px] w-full items-center gap-2.5 px-3.5 text-left text-[14px] font-medium transition-colors hover:bg-primary/8"
        onclick={() => onRefund(movement)}
      >
        <MaterialIcon icon={iconCheckCircle} size={20} class="text-muted-foreground" />
        <span>Reimburse</span>
      </button>
    {/if}
    {#if hasDebt}
      <button
        type="button"
        class="flex min-h-[52px] w-full items-center gap-2.5 px-3.5 text-left text-[14px] font-medium transition-colors hover:bg-primary/8"
        onclick={() => onGoToDebt(movement)}
      >
        <MaterialIcon icon={iconGroup} size={20} class="text-muted-foreground" />
        <span>Go to debt</span>
      </button>
    {/if}
    <button
      type="button"
      class="flex min-h-[52px] w-full items-center gap-2.5 px-3.5 text-left text-[14px] font-medium text-destructive transition-colors hover:bg-destructive/10"
      onclick={() => onDelete(movement.id)}
    >
      <MaterialIcon icon={iconDelete} size={20} />
      <span>Delete</span>
    </button>
  </div>
</div>
