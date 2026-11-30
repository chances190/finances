<script lang="ts">
import { Delete02Icon, PlusSignIcon } from '@hugeicons/core-free-icons'
import FieldError from '@/components/common/FieldError.svelte'
import HugeiconsIcon from '@/components/common/Icon.svelte'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { MoneyInput } from '@/components/ui/money-input'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { formatCurrency, formatPlainCurrency, parseCurrency } from '@/lib/currency'
import type { SplitMode, SplitPerson } from './split-types'

interface Props {
  splitMode: SplitMode
  people: SplitPerson[]
  touchedPeople: Record<string, boolean>
  overBy: number
  userShare: number
  shareTotal: number
  onModeChange: (mode: SplitMode) => void
  onPersonUpdate: (index: number, patch: Partial<SplitPerson>) => void
  onPersonBlur: (id: string) => void
  onRemovePerson: (index: number) => void
  onAddPerson: () => void
}

let {
  splitMode,
  people,
  touchedPeople,
  overBy,
  userShare,
  shareTotal,
  onModeChange,
  onPersonUpdate,
  onPersonBlur,
  onRemovePerson,
  onAddPerson,
}: Props = $props()
</script>

<div class="space-y-2 border-t border-border pt-3">
  <Label class="text-xs font-medium">Split</Label>
  <SegmentedControl
    aria-label="Split mode"
    class="w-full"
    value={splitMode}
    onValueChange={(value) => onModeChange(value as SplitMode)}
    options={[
      { value: 'none', label: 'Only me' },
      { value: 'even', label: 'Evenly' },
      { value: 'for-them', label: 'For them' },
      { value: 'custom', label: 'Custom' },
    ]}
  />

  {#if splitMode !== 'none'}
    <div class="space-y-2">
      {#each people as person, index (person.id)}
        {@const nameError =
          touchedPeople[person.id] && !person.name.trim() ? 'Name is required' : null}
        <div class="space-y-1">
          <div class="flex items-center gap-2">
            <Input
              placeholder="Person name"
              aria-label={`Person ${index + 1} name`}
              value={person.name}
              id={`tx-split-${person.id}`}
              aria-invalid={Boolean(nameError)}
              aria-describedby={nameError ? `tx-split-${person.id}-error` : undefined}
              oninput={(event) => onPersonUpdate(index, { name: event.currentTarget.value })}
              onblur={() => onPersonBlur(person.id)}
              class="min-w-0 flex-1"
            />
            {#if splitMode === 'custom'}
              <MoneyInput
                aria-label={`${person.name || `Person ${index + 1}`} amount`}
                value={person.amount ? formatPlainCurrency(person.amount) : ''}
                onValueChange={(value) => onPersonUpdate(index, { amount: parseCurrency(value) })}
                class="w-24 shrink-0 text-right font-mono"
              />
            {:else}
              <span
                class="w-24 shrink-0 text-right font-mono text-sm tabular-nums text-muted-foreground"
              >
                {formatCurrency(person.amount)}
              </span>
            {/if}
            <Button
              variant="ghost"
              size="icon"
              class="size-10 shrink-0 text-destructive hover:text-destructive sm:size-8"
              onclick={() => onRemovePerson(index)}
              aria-label={`Remove ${person.name || `person ${index + 1}`}`}
            >
              <HugeiconsIcon icon={Delete02Icon} size={16} />
            </Button>
          </div>
          {#if nameError}
            <FieldError id={`tx-split-${person.id}-error`} message={nameError} />
          {/if}
        </div>
      {/each}

      <Button variant="outline" class="w-full" onclick={onAddPerson}>
        <HugeiconsIcon icon={PlusSignIcon} size={12} class="size-3.5" /> Add person
      </Button>

      <div
        class="flex h-10 items-center justify-between rounded-lg border border-border bg-muted/40 px-3 text-xs"
      >
        <span class="flex items-baseline gap-1.5">
          <span class="text-muted-foreground">You</span>
          <span
            class="font-mono tabular-nums {overBy > 0
              ? 'font-medium text-destructive'
              : 'text-foreground'}"
          >
            {formatCurrency(userShare)}
          </span>
        </span>
        <span class="flex items-baseline gap-1.5">
          <span class="text-muted-foreground">Owed to you</span>
          <span class="font-mono tabular-nums">{formatCurrency(shareTotal)}</span>
        </span>
      </div>

      {#if overBy > 0}
        <p role="alert" class="text-xs text-destructive">
          Amounts owed exceed the purchase by {formatCurrency(overBy)}.
        </p>
      {/if}
    </div>
  {/if}
</div>
