<script lang="ts">
import iconCheckCircle from '@ktibow/iconset-material-symbols/check-circle'
import iconDelete from '@ktibow/iconset-material-symbols/delete'
import iconEdit from '@ktibow/iconset-material-symbols/edit'
import iconGroup from '@ktibow/iconset-material-symbols/group'
import { Icon } from 'm3-svelte'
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
  installmentInfo,
  linkedPurchase,
  type Movement,
  monthRelation,
  movementMonth,
  outstandingMovements,
  refundAmount,
  refundableAmount,
  reimbursementSummary,
} from '@/domain/ledger'
import { formatCurrency } from '@/lib/currency'

interface Props {
  movement: Movement
  allMovements: Movement[]
  onEdit: (movement: Movement) => void
  onRefund: (movement: Movement) => void
  onDelete: (id: string) => void
  onGoToDebt: (movement: Movement) => void
}

let { movement, allMovements, onEdit, onRefund, onDelete, onGoToDebt }: Props = $props()

const category = $derived(categoryOf(movement))
const installment = $derived(installmentInfo(movement, allMovements))
const debtRows = $derived(
  (['receivable', 'payable'] as const).flatMap((direction) =>
    outstandingMovements(allMovements, direction).filter((row) => row.movementId === movement.id),
  ),
)
const detail = $derived(detailOf(movement, debtRows))
const counterparties = $derived([
  ...new Set(
    movement.postings.flatMap((posting) => (posting.counterparty ? [posting.counterparty] : [])),
  ),
])
const canEdit = $derived(movement.kind === 'purchase' || movement.kind === 'income')
const refundable = $derived(
  movement.kind === 'purchase' ? refundableAmount(movement, allMovements) : 0,
)
const reimbursement = $derived(
  movement.kind === 'purchase' ? reimbursementSummary(movement, allMovements) : null,
)
const purchase = $derived(
  movement.kind === 'refund' ? linkedPurchase(movement, allMovements) : null,
)
const hasDebt = $derived(
  movement.kind === 'purchase' &&
    movement.postings.some(
      (posting) => posting.account === 'receivable' || posting.account === 'payable',
    ),
)
const amount = $derived(
  movement.kind === 'purchase' ? grossPurchaseAmount(movement) : amountOf(movement),
)
const isFuture = $derived(monthRelation(movementMonth(movement)) === 'future')

function formatDate(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}
</script>

<div class={isFuture ? 'opacity-70' : undefined}>
  <div class="tx-entry-detail-head">
    <div class="min-w-0">
      <div class="tx-entry-detail-amount {amountClass(movement)}">
        {movement.kind === 'income' ? '+' : ''}{formatCurrency(amount)}
      </div>
      <p class="mt-1 text-[15px] font-medium">{movement.description}</p>
    </div>
    {#if kindLabelOf(movement)}
      <Badge variant="outline" class="shrink-0 text-[10px]">{kindLabelOf(movement)}</Badge>
    {/if}
    {#if reimbursement && reimbursement.status !== 'none'}
      <Badge variant="outline" class="shrink-0 text-[10px]">
        {reimbursement.status === 'full' ? 'Reimbursed' : 'Partially reimbursed'}
      </Badge>
    {/if}
  </div>

  <div class="tx-entry-kv">
    <div><span>Date</span><strong>{formatDate(movement.date)}</strong></div>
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
            <strong class="shrink-0 font-medium">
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
        <span class="text-xs text-muted-foreground">
          {formatCurrency(reimbursement.reimbursed)} of {formatCurrency(reimbursement.total)}
        </span>
      </div>
      <div class="mt-1.5 space-y-1.5 text-xs">
        {#each reimbursement.refunds as refund (refund.id)}
          <div class="flex items-baseline justify-between gap-3">
            <span class="min-w-0 truncate text-muted-foreground">
              {formatDate(refund.date)} · {paymentLabelOf(refund)}
            </span>
            <strong class="shrink-0 font-medium">{formatCurrency(refundAmount(refund))}</strong>
          </div>
        {/each}
      </div>
    </div>
  {/if}

  {#if detail && debtRows.length === 0}
    <p class="tx-entry-detail-note">{detail}</p>
  {/if}

  <div class="panel mt-4 flex flex-col overflow-hidden">
    {#if canEdit}
      <button
        type="button"
        class="flex min-h-[52px] w-full items-center gap-3.5 px-4 text-left text-[15px] font-medium transition-colors hover:bg-primary/8"
        onclick={() => onEdit(movement)}
      >
        <Icon icon={iconEdit} size={22} class="text-muted-foreground" />
        <span>Edit entry</span>
      </button>
    {/if}
    {#if refundable > 0.004}
      <button
        type="button"
        class="flex min-h-[52px] w-full items-center gap-3.5 border-t border-border px-4 text-left text-[15px] font-medium transition-colors hover:bg-primary/8"
        onclick={() => onRefund(movement)}
      >
        <Icon icon={iconCheckCircle} size={22} class="text-muted-foreground" />
        <span>Reimburse</span>
      </button>
    {/if}
    {#if hasDebt}
      <button
        type="button"
        class="flex min-h-[52px] w-full items-center gap-3.5 border-t border-border px-4 text-left text-[15px] font-medium transition-colors hover:bg-primary/8"
        onclick={() => onGoToDebt(movement)}
      >
        <Icon icon={iconGroup} size={22} class="text-muted-foreground" />
        <span>Go to debt</span>
      </button>
    {/if}
    <button
      type="button"
      class="flex min-h-[52px] w-full items-center gap-3.5 border-t border-border px-4 text-left text-[15px] font-medium text-destructive transition-colors hover:bg-destructive/10"
      onclick={() => onDelete(movement.id)}
    >
      <Icon icon={iconDelete} size={22} />
      <span>Delete</span>
    </button>
  </div>
</div>
