<script lang="ts">
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatCurrency } from '@/lib/currency'
import DebtPersonAvatar from './DebtPersonAvatar.svelte'
import DebtRowActions from './DebtRowActions.svelte'
import type { PersonData } from './debt-helpers'
import PersonStatus from './PersonStatus.svelte'

interface Props {
  people: PersonData[]
  relation: 'receivable' | 'payable'
  onOpenPerson: (counterparty: string) => void
  onSettlePerson: (person: PersonData) => void
  onSettleCustomPerson: (person: PersonData) => void
}

let { people, relation, onOpenPerson, onSettlePerson, onSettleCustomPerson }: Props = $props()
</script>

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
              <DebtPersonAvatar name={person.counterparty} open={!person.allSettled} small />
              <button
                type="button"
                class="text-left hover:underline"
                onclick={() => onOpenPerson(person.counterparty)}
              >
                {person.counterparty}
              </button>
              <PersonStatus {person} />
            </span>
          </TableCell>
          <TableCell class="text-right font-mono">
            {formatCurrency(person.outstanding)}
          </TableCell>
          <TableCell class="text-right text-xs text-muted-foreground">
            {person.count}
          </TableCell>
          <TableCell class="text-right">
            <div class="flex justify-end">
              <DebtRowActions
                counterparty={person.counterparty}
                outstanding={person.outstanding}
                sizeClass="size-8"
                preposition="with"
                onCustom={() => onSettleCustomPerson(person)}
                onSettle={() => onSettlePerson(person)}
              />
            </div>
          </TableCell>
        </TableRow>
      {/each}
    </TableBody>
  </Table>
</div>
