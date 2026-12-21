<script lang="ts">
import { ArrowDown01Icon } from '@hugeicons/core-free-icons'
import { Select as SelectPrimitive } from 'bits-ui'
import HugeiconsIcon from '@/components/common/Icon.svelte'
import { cn, type WithoutChild } from '@/lib/utils.js'

let {
  ref = $bindable(null),
  class: className,
  children,
  size = 'default',
  ...restProps
}: WithoutChild<SelectPrimitive.TriggerProps> & {
  size?: 'sm' | 'default'
} = $props()
</script>

<SelectPrimitive.Trigger
  bind:ref
  data-slot="select-trigger"
  data-size={size}
  class={cn(
    "data-placeholder:text-muted-foreground gap-2 rounded-[10px] border-0 bg-surface-container-high px-3.5 py-1 text-[15px] font-medium transition-shadow select-none outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:cursor-not-allowed disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 flex w-fit items-center justify-between whitespace-nowrap *:data-[slot=select-value]:line-clamp-1 *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center *:data-[slot=select-value]:gap-2",
    !size || size === 'default' ? 'h-[var(--control-h)]' : 'h-10',
    className,
  )}
  {...restProps}
>
  {@render children?.()}
  <HugeiconsIcon
    icon={ArrowDown01Icon}
    size={16}
    class="text-muted-foreground size-4 pointer-events-none"
  />
</SelectPrimitive.Trigger>
