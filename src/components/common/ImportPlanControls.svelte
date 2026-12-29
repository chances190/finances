<script lang="ts">
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select'
import type { ImportPlan, MatchAction } from '@/data/exchange/reconcile'
import { movementTotal } from '@/domain/ledger'
import { formatCurrency } from '@/lib/currency'

interface Props {
  plan: ImportPlan
  onUpdate: (patch: Partial<ImportPlan>) => void
}

let { plan, onUpdate }: Props = $props()

const ACTION_LABELS: Record<MatchAction, string> = {
  link: 'Use existing',
  overwrite: 'Replace existing',
  keep: 'Add separately',
}

const refundLabels = $derived(
  plan.movement.kind === 'refund'
    ? { link: 'Link to purchase', overwrite: 'Link to purchase', keep: 'Add without purchase' }
    : ACTION_LABELS,
)

const targetLabel = $derived.by(() => {
  const candidate = plan.candidates.find((item) => item.id === plan.targetId)
  return candidate
    ? `${candidate.description} · ${candidate.date} · ${formatCurrency(movementTotal(candidate))}`
    : 'Choose purchase…'
})

const actionLabel = $derived(plan.action ? refundLabels[plan.action] : 'Choose…')
</script>

<div class="w-full max-w-56 space-y-1">
  {#if plan.candidates.length > 1}
    <Select
      type="single"
      value={plan.targetId ?? 'unset'}
      onValueChange={(value) =>
        onUpdate(
          value === 'unset'
            ? { targetId: null }
            : { targetId: value, ...(plan.action === 'keep' ? { action: 'link' } : {}) },
        )}
    >
      <SelectTrigger class="h-8 w-full min-w-0 text-xs" aria-label="Choose the purchase to match">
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
  {:else}
    <p class="truncate text-[11px] text-muted-foreground">
      Matches {plan.candidates[0].description} · {plan.candidates[0].date}
    </p>
  {/if}
  <Select
    type="single"
    value={plan.action ?? 'unset'}
    onValueChange={(value) => {
      const action = value as MatchAction
      const targetId =
        plan.targetId ?? (action === 'keep' ? null : (plan.candidates[0]?.id ?? null))
      onUpdate({ action, targetId })
    }}
  >
    <SelectTrigger class="h-8 w-full min-w-0 text-xs" aria-label="What to do with this match">
      {actionLabel}
    </SelectTrigger>
    <SelectContent>
      <SelectItem value="link">{refundLabels.link}</SelectItem>
      {#if plan.movement.kind !== 'refund'}
        <SelectItem value="overwrite">{refundLabels.overwrite}</SelectItem>
      {/if}
      <SelectItem value="keep">{refundLabels.keep}</SelectItem>
    </SelectContent>
  </Select>
</div>
