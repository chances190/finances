<script lang="ts">
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select'
import type { ImportPlan, MatchAction } from '@/data/exchange/reconcile'
import {
  categoryOf,
  MOVEMENT_KIND_LABELS,
  type Movement,
  movementTotal,
  paymentMethodOf,
} from '@/domain/ledger'
import { formatCurrency } from '@/lib/currency'

interface Props {
  plan: ImportPlan
  onUpdate: (patch: Partial<ImportPlan>) => void
}

let { plan, onUpdate }: Props = $props()

const isRefund = $derived(plan.movement.kind === 'refund')

const keepsIncoming = $derived(isRefund ? true : plan.action !== 'link')
const keepsExisting = $derived(isRefund ? plan.action === 'link' : plan.action !== 'overwrite')
const incomingLocked = $derived(isRefund || (keepsIncoming && !keepsExisting))
const existingLocked = $derived(keepsExisting && !keepsIncoming)

const selectedCandidate = $derived(
  plan.candidates.find((item) => item.id === plan.targetId) ??
    (plan.candidates.length === 1 ? plan.candidates[0] : null),
)

const targetLabel = $derived(
  selectedCandidate
    ? `${selectedCandidate.description} · ${selectedCandidate.date} · ${formatCurrency(movementTotal(selectedCandidate))}`
    : 'Choose purchase…',
)

function movementMeta(movement: Movement): string {
  const kind = MOVEMENT_KIND_LABELS[movement.kind]
  const payment = paymentMethodOf(movement) ?? '—'
  const category = categoryOf(movement)
  return `${movement.date} · ${kind} · ${payment}${category ? ` · ${category}` : ''}`
}

function setSelection(incomingKept: boolean, existingKept: boolean) {
  if (!incomingKept && !existingKept) return
  if (isRefund) {
    onUpdate({
      action: existingKept ? 'link' : 'keep',
      targetId: existingKept ? (plan.targetId ?? plan.candidates[0]?.id ?? null) : null,
    })
    return
  }
  const action: MatchAction = incomingKept ? (existingKept ? 'keep' : 'overwrite') : 'link'
  const targetId =
    action === 'keep' ? plan.targetId : (plan.targetId ?? plan.candidates[0]?.id ?? null)
  onUpdate({ action, targetId })
}
</script>

<div>
  <div
    class={`flex items-start gap-2.5 border-l-2 px-3.5 py-3 ${
      keepsIncoming
        ? 'border-l-primary bg-secondary-container/60'
        : 'border-l-transparent opacity-60'
    }`}
  >
    <label
      for={`import-incoming-${plan.movement.id}`}
      class={['flex w-24 shrink-0 items-start gap-2 pt-0.5', { 'cursor-pointer': !incomingLocked }]}
    >
      <Checkbox
        id={`import-incoming-${plan.movement.id}`}
        class="disabled:cursor-default disabled:opacity-100"
        checked={keepsIncoming}
        disabled={incomingLocked}
        onCheckedChange={(checked) => setSelection(checked === true, keepsExisting)}
        aria-label="Keep incoming transaction"
      />
      <span class="pt-0.5 text-[10px] font-semibold tracking-wide text-primary uppercase">
        Incoming
      </span>
    </label>
    <div class="min-w-0 flex-1 space-y-0.5">
      <div class="flex justify-between gap-2">
        <span class="truncate text-sm font-medium">{plan.movement.description}</span>
        <span class="shrink-0 font-mono text-sm"
          >{formatCurrency(movementTotal(plan.movement))}</span
        >
      </div>
      <p class="text-xs text-muted-foreground">{movementMeta(plan.movement)}</p>
    </div>
  </div>

  {#if plan.candidates.length > 0}
    <div
      class={`flex items-start gap-2.5 border-t border-l-2 border-t-border/50 px-3.5 py-3 ${
        keepsExisting
          ? 'border-l-muted-foreground/50 bg-secondary-container/60'
          : 'border-l-transparent opacity-60'
      }`}
    >
      <label
        for={`import-existing-${plan.movement.id}`}
        class={[
          'flex w-24 shrink-0 items-start gap-2 pt-0.5',
          { 'cursor-pointer': !existingLocked },
        ]}
      >
        <Checkbox
          id={`import-existing-${plan.movement.id}`}
          class="disabled:cursor-default disabled:opacity-100"
          checked={keepsExisting}
          disabled={existingLocked}
          onCheckedChange={(checked) => setSelection(keepsIncoming, checked === true)}
          aria-label="Keep existing transaction"
        />
        <span
          class="pt-0.5 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase"
        >
          Existing
        </span>
      </label>
      <div class="min-w-0 flex-1 space-y-1">
        {#if plan.candidates.length > 1}
          <Select
            type="single"
            value={plan.targetId ?? 'unset'}
            onValueChange={(value) =>
              onUpdate(
                value === 'unset'
                  ? { targetId: null, ...(plan.action !== 'keep' ? { action: 'keep' } : {}) }
                  : { targetId: value, ...(plan.action === 'keep' ? { action: 'link' } : {}) },
              )}
          >
            <SelectTrigger
              class="h-8 w-full min-w-0 text-xs"
              aria-label="Choose the purchase to match"
            >
              {targetLabel}
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="unset">Choose purchase…</SelectItem>
              {#each plan.candidates as candidate (candidate.id)}
                <SelectItem value={candidate.id}>
                  {candidate.description} · {candidate.date} ·
                  {formatCurrency(movementTotal(candidate))}
                </SelectItem>
              {/each}
            </SelectContent>
          </Select>
        {/if}
        {#if selectedCandidate}
          <div class="flex justify-between gap-2">
            <span class="truncate text-sm font-medium">{selectedCandidate.description}</span>
            <span class="shrink-0 font-mono text-sm">
              {formatCurrency(movementTotal(selectedCandidate))}
            </span>
          </div>
          <p class="text-xs text-muted-foreground">{movementMeta(selectedCandidate)}</p>
        {:else}
          <p class="text-xs text-muted-foreground">Select the purchase this matches.</p>
        {/if}
      </div>
    </div>
  {/if}
</div>
