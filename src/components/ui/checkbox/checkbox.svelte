<script lang="ts">
import { MinusSignIcon, Tick02Icon } from '@hugeicons/core-free-icons'
import { Checkbox as CheckboxPrimitive } from 'bits-ui'
import HugeiconsIcon from '@/components/common/Icon.svelte'
import { cn, type WithoutChildrenOrChild } from '@/lib/utils.js'

let {
  ref = $bindable(null),
  checked = $bindable(false),
  indeterminate = $bindable(false),
  class: className,
  ...restProps
}: WithoutChildrenOrChild<CheckboxPrimitive.RootProps> = $props()
</script>

<CheckboxPrimitive.Root
  bind:ref
  data-slot="checkbox"
  class={cn(
    'flex size-[22px] items-center justify-center rounded-full border-[1.5px] border-outline bg-transparent transition-colors data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary data-[state=indeterminate]:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-40 relative shrink-0',
    className,
  )}
  bind:checked
  bind:indeterminate
  {...restProps}
>
  {#snippet children({ checked, indeterminate })}
    <div
      data-slot="checkbox-indicator"
      class="[&>svg]:size-3.5 grid place-content-center text-current transition-none"
    >
      {#if checked}
        <HugeiconsIcon icon={Tick02Icon} size={16} />
      {:else if indeterminate}
        <HugeiconsIcon icon={MinusSignIcon} size={16} />
      {/if}
    </div>
  {/snippet}
</CheckboxPrimitive.Root>
