<script lang="ts">
import { CheckmarkCircle02Icon, PercentIcon, Undo02Icon } from '@hugeicons/core-free-icons'
import HugeiconsIcon from '@/components/common/Icon.svelte'
import { Button } from '@/components/ui/button'
import { MONEY_EPSILON } from '@/domain/constants'
import { formatCurrency } from '@/lib/currency'

interface Props {
  counterparty: string
  outstanding: number
  sizeClass: string
  iconSize?: number
  preposition?: 'from' | 'with'
  stopPropagation?: boolean
  onCustom: () => void
  onSettle: () => void
  onUndo?: () => void
}

let {
  counterparty,
  outstanding,
  sizeClass,
  iconSize = 16,
  preposition = 'from',
  stopPropagation = false,
  onCustom,
  onSettle,
  onUndo,
}: Props = $props()

function activate(event: MouseEvent, action: () => void) {
  if (stopPropagation) event.stopPropagation()
  action()
}
</script>

{#if outstanding <= MONEY_EPSILON}
  {#if onUndo}
    <Button
      variant="ghost"
      size="icon"
      class="{sizeClass} shrink-0"
      title={`Undo settlement for ${counterparty}`}
      aria-label={`Undo settlement for ${counterparty}`}
      onclick={(event) => activate(event, onUndo)}
    >
      <HugeiconsIcon
        icon={Undo02Icon}
        size={iconSize}
        class={iconSize === 16 ? 'size-4' : undefined}
      />
    </Button>
  {/if}
{:else}
  <Button
    variant="ghost"
    size="icon"
    class="{sizeClass} shrink-0"
    title={`Settle a different amount with ${counterparty}`}
    aria-label={`Settle a different amount with ${counterparty}`}
    onclick={(event) => activate(event, onCustom)}
  >
    <HugeiconsIcon
      icon={PercentIcon}
      size={iconSize}
      class={iconSize === 16 ? 'size-4' : undefined}
    />
  </Button>
  <Button
    variant="ghost"
    size="icon"
    class="{sizeClass} shrink-0"
    title={`Settle ${formatCurrency(outstanding)} ${preposition} ${counterparty}`}
    aria-label={`Settle ${formatCurrency(outstanding)} ${preposition} ${counterparty}`}
    onclick={(event) => activate(event, onSettle)}
  >
    <HugeiconsIcon
      icon={CheckmarkCircle02Icon}
      size={iconSize}
      class={iconSize === 16 ? 'size-4' : undefined}
    />
  </Button>
{/if}
