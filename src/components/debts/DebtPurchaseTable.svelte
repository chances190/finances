<script lang="ts">
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { MONEY_EPSILON } from '@/domain/constants'
import type { OutstandingMovement } from '@/domain/ledger'
import { formatCurrency } from '@/lib/currency'
import DebtPersonAvatar from './DebtPersonAvatar.svelte'
import DebtRowActions from './DebtRowActions.svelte'
import { groupStatus, type PurchaseGroup, settlementHistory } from './debt-helpers'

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
    <DebtPersonAvatar name={row.counterparty} {open} small />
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
        {@const status = groupStatus(group)}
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
              {@render info(row, row.outstanding > MONEY_EPSILON)}
            </TableCell>
            <TableCell class="text-right align-middle">
              <div class="flex justify-end">
                <DebtRowActions
                  counterparty={row.counterparty}
                  outstanding={row.outstanding}
                  sizeClass="size-7"
                  onCustom={() => onSettleCustom(row)}
                  onSettle={() => onSettleRows([row])}
                  onUndo={() => onUndoSettlement(row)}
                />
              </div>
            </TableCell>
          </TableRow>
        {/each}
      {/each}
    </TableBody>
  </Table>
</div>
