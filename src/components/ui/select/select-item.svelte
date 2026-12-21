<script lang="ts">
import { Tick02Icon } from '@hugeicons/core-free-icons'
import { Select as SelectPrimitive } from 'bits-ui'
import HugeiconsIcon from '@/components/common/Icon.svelte'
import { cn, type WithoutChild } from '@/lib/utils.js'

let {
  ref = $bindable(null),
  class: className,
  value,
  label,
  children: childrenProp,
  ...restProps
}: WithoutChild<SelectPrimitive.ItemProps> = $props()
</script>

<SelectPrimitive.Item
  bind:ref
  {value}
  {label}
  data-slot="select-item"
  class={cn(
    "focus:bg-secondary focus:text-secondary-foreground gap-2 rounded-[8px] py-2.5 pr-3 pl-3 min-h-11 text-sm data-highlighted:bg-secondary data-highlighted:text-secondary-foreground [&_svg:not([class*='size-'])]:size-4 *:[span]:last:flex *:[span]:last:items-center *:[span]:last:gap-2 relative flex w-full cursor-default items-center outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
    className,
  )}
  {...restProps}
>
  {#snippet children({ selected, highlighted })}
    <span class="flex flex-1 gap-2 shrink-0 items-center whitespace-nowrap">
      {#if childrenProp}
        {@render childrenProp({ selected, highlighted })}
      {:else}
        {label || value}
      {/if}
      {#if selected}
        <HugeiconsIcon icon={Tick02Icon} size={16} class="size-3.5 shrink-0 text-primary" />
      {/if}
    </span>
  {/snippet}
</SelectPrimitive.Item>
