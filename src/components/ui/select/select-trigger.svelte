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
    "border-input data-placeholder:text-muted-foreground aria-invalid:border-destructive gap-2 rounded-[4px] border bg-transparent px-3 py-1 text-sm font-medium transition-colors select-none outline-none focus-visible:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 flex w-fit items-center justify-between whitespace-nowrap *:data-[slot=select-value]:line-clamp-1 *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center *:data-[slot=select-value]:gap-2",
    !size || size === 'default' ? 'h-[var(--control-h)]' : 'h-9',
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
