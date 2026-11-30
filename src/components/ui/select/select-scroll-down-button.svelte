<script lang="ts">
import { ArrowDown01Icon } from '@hugeicons/core-free-icons'
import { Select as SelectPrimitive } from 'bits-ui'
import HugeiconsIcon from '@/components/common/Icon.svelte'
import { cn, type WithoutChildrenOrChild } from '@/lib/utils.js'

let {
  ref = $bindable(null),
  class: className,
  ...restProps
}: WithoutChildrenOrChild<SelectPrimitive.ScrollDownButtonProps> = $props()
</script>

<SelectPrimitive.ScrollDownButton
  bind:ref
  data-slot="select-scroll-down-button"
  class={cn(
    "bg-popover z-10 flex cursor-default items-center justify-center py-1 [&_svg:not([class*='size-'])]:size-4",
    className,
  )}
  {...restProps}
>
  <HugeiconsIcon icon={ArrowDown01Icon} size={16} />
</SelectPrimitive.ScrollDownButton>
