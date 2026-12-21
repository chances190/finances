<script lang="ts">
import { CheckmarkCircle02Icon, PercentIcon } from '@hugeicons/core-free-icons'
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
import { formatCurrency } from '@/lib/currency'
import { BADGE_GREEN, initialsOf, type PersonData } from './debt-helpers'

interface Props {
  people: PersonData[]
  relation: 'receivable' | 'payable'
  onOpenPerson: (counterparty: string) => void
  onSettlePerson: (person: PersonData) => void
  onSettleCustomPerson: (person: PersonData) => void
}

let { people, relation, onOpenPerson, onSettlePerson, onSettleCustomPerson }: Props = $props()
</script>

{#snippet status(person: PersonData)}
  {#if person.allSettled}
    <Badge variant="outline" class={BADGE_GREEN}>Paid</Badge>
  {:else if person.anySettled}
    <span title="Partially paid">
      <HugeiconsIcon
        icon={PercentIcon}
        size={16}
        class="size-3.5 text-tertiary"
        aria-label="Partially paid"
      />
    </span>
  {/if}
{/snippet}

<div class="panel overflow-hidden">
  <Table>
    <TableHeader>
      <TableRow>
        <TableHead>Person</TableHead>
        <TableHead class="text-right">
          {relation === 'receivable' ? 'Owed to you' : 'You owe'}
        </TableHead>
        <TableHead class="text-right">Purchases</TableHead>
        <TableHead class="text-right">Actions</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {#each people as person (person.counterparty)}
        <TableRow>
          <TableCell class="font-medium">
            <span class="inline-flex items-center gap-2">
              <span
                class="grid size-7 shrink-0 place-items-center rounded-[8px] text-[11px] font-semibold {person.allSettled
                  ? 'bg-surface-container-high text-muted-foreground'
                  : 'bg-secondary-container text-primary'}"
                aria-hidden="true"
              >
                {initialsOf(person.counterparty)}
              </span>
              <button
                type="button"
                class="text-left hover:underline"
                onclick={() => onOpenPerson(person.counterparty)}
              >
                {person.counterparty}
              </button>
              {@render status(person)}
            </span>
          </TableCell>
          <TableCell class="text-right font-mono">
            {formatCurrency(person.outstanding)}
          </TableCell>
          <TableCell class="text-right text-xs text-muted-foreground">
            {person.count}
          </TableCell>
          <TableCell class="text-right">
            {#if person.outstanding > 0.004}
              <div class="flex justify-end">
                <Button
                  variant="ghost"
                  size="icon"
                  class="size-8"
                  title={`Settle a different amount with ${person.counterparty}`}
                  aria-label={`Settle a different amount with ${person.counterparty}`}
                  onclick={() => onSettleCustomPerson(person)}
                >
                  <HugeiconsIcon icon={PercentIcon} size={16} class="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  class="size-8"
                  title={`Settle ${formatCurrency(person.outstanding)} with ${person.counterparty}`}
                  aria-label={`Settle ${formatCurrency(person.outstanding)} with ${person.counterparty}`}
                  onclick={() => onSettlePerson(person)}
                >
                  <HugeiconsIcon icon={CheckmarkCircle02Icon} size={16} class="size-4" />
                </Button>
              </div>
            {/if}
          </TableCell>
        </TableRow>
      {/each}
    </TableBody>
  </Table>
</div>
