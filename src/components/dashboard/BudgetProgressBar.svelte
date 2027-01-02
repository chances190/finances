<script lang="ts">
import { cn } from '@/lib/utils'

interface Props {
  spent: number
  budget: number
  scaleMax: number
  overflow?: boolean
  showMarker?: boolean
  class?: string
}

let { spent, budget, scaleMax, overflow, showMarker, class: className }: Props = $props()

const spentWidth = $derived((spent / scaleMax) * 100)
const budgetWidth = $derived(budget > 0 ? (budget / scaleMax) * 100 : 0)
const showOverflow = $derived(overflow ?? budget > 0)
const markerVisible = $derived(showMarker ?? budget > 0)
const withinWidth = $derived(showOverflow ? Math.min(spentWidth, budgetWidth) : spentWidth)
const overWidth = $derived(showOverflow ? Math.max(0, spentWidth - budgetWidth) : 0)
</script>

<div class={cn('relative', className)}>
  <div class="h-2.5 overflow-hidden rounded bg-muted">
    <div class="absolute inset-y-0 left-0 bg-brand" style="width: {withinWidth}%"></div>
    {#if overWidth > 0}
      <div
        class="absolute inset-y-0 bg-negative"
        style="left: {budgetWidth}%; width: {overWidth}%"
      ></div>
    {/if}
  </div>
  {#if markerVisible}
    <div
      class="pointer-events-none absolute -top-1 -bottom-1 w-[2px] rounded bg-foreground/80"
      style="left: {budgetWidth}%"
    ></div>
  {/if}
</div>
