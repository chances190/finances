<script lang="ts">
import { CheckmarkCircle02Icon, PercentIcon, Undo02Icon } from '@hugeicons/core-free-icons'
import HugeiconsIcon from '@/components/common/Icon.svelte'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { OutstandingMovement } from '@/domain/ledger'
import { formatCurrency } from '@/lib/currency'
import { groupStatus, initialsOf, type PurchaseGroup, settlementHistory } from './debt-helpers'

interface Props {
  groups: PurchaseGroup[]
  onOpenPurchase: (group: PurchaseGroup) => void
  onSettleRows: (rows: OutstandingMovement[]) => void
  onSettleCustom: (row: OutstandingMovement) => void
  onUndoSettlement: (row: OutstandingMovement) => void
}

let { groups, onOpenPurchase, onSettleRows, onSettleCustom, onUndoSettlement }: Props = $props()
</script>

{#snippet info(row: OutstandingMovement, open: boolean)}
  <div class="flex items-center gap-2">
    <span
      class="grid size-7 shrink-0 place-items-center rounded-[8px] text-[11px] font-semibold {open
        ? 'bg-secondary-container text-primary'
        : 'bg-surface-container-high text-muted-foreground'}"
      aria-hidden="true"
    >
      {initialsOf(row.counterparty)}
    </span>
    <div class="min-w-0">
      <p class="text-sm leading-normal text-muted-foreground {open ? '' : 'line-through'}">
        <span class="font-medium text-foreground">{row.counterparty}</span>:
        <span class="font-mono">{formatCurrency(open ? row.outstanding : row.total)}</span>
      </p>
      {#if settlementHistory(row)}
        <p class="text-xs leading-normal text-muted-foreground">{settlementHistory(row)}</p>
      {/if}
    </div>
  </div>
{/snippet}

{#snippet controls(row: OutstandingMovement)}
  {#if row.outstanding <= 0.004}
    <Button
      variant="ghost"
      size="icon"
      class="size-7 shrink-0"
      title={`Undo settlement for ${row.counterparty}`}
      aria-label={`Undo settlement for ${row.counterparty}`}
      onclick={() => onUndoSettlement(row)}
    >
      <HugeiconsIcon icon={Undo02Icon} size={16} class="size-4" />
    </Button>
  {:else}
    <Button
      variant="ghost"
      size="icon"
      class="size-7 shrink-0"
      title={`Settle a different amount with ${row.counterparty}`}
      aria-label={`Settle a different amount with ${row.counterparty}`}
      onclick={() => onSettleCustom(row)}
    >
      <HugeiconsIcon icon={PercentIcon} size={16} class="size-4" />
    </Button>
    <Button
      variant="ghost"
      size="icon"
      class="size-7 shrink-0"
      title={`Settle ${formatCurrency(row.outstanding)} from ${row.counterparty}`}
      aria-label={`Settle ${formatCurrency(row.outstanding)} from ${row.counterparty}`}
      onclick={() => onSettleRows([row])}
    >
      <HugeiconsIcon icon={CheckmarkCircle02Icon} size={16} class="size-4" />
    </Button>
  {/if}
{/snippet}

<div class="panel overflow-hidden">
  <Table class="table-fixed">
    <TableHeader>
      <TableRow>
        <TableHead class="w-36">Due</TableHead>
        <TableHead class="w-28 text-right">Amount</TableHead>
        <TableHead>Purchase</TableHead>
        <TableHead>Split</TableHead>
        <TableHead class="w-20 text-right">Actions</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {#each groups as group (group.movementId)}
        {@const allSettled = group.rows.every((row) => row.outstanding <= 0.004)}
        {@const status = groupStatus(group, allSettled)}
        {#each group.rows as row, index (row.counterparty)}
          <TableRow>
            {#if index === 0}
              <TableCell rowspan={group.rows.length} class="align-top">
                <Badge variant="outline" class={status.color}>{status.label}</Badge>
              </TableCell>
              <TableCell rowspan={group.rows.length} class="text-right align-top font-mono">
                {formatCurrency(group.outstanding)}
              </TableCell>
              <TableCell rowspan={group.rows.length} class="align-top font-medium">
                <button
                  type="button"
                  class="text-left hover:underline"
                  onclick={() => onOpenPurchase(group)}
                >
                  {group.description}
                </button>
              </TableCell>
            {/if}
            <TableCell class="align-middle">
              {@render info(row, row.outstanding > 0.004)}
            </TableCell>
            <TableCell class="text-right align-middle">
              <div class="flex justify-end">
                {@render controls(row)}
              </div>
            </TableCell>
          </TableRow>
        {/each}
      {/each}
    </TableBody>
  </Table>
</div>
