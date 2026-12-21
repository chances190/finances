<script lang="ts">
import type { HTMLAttributes } from 'svelte/elements'
import { cn, type WithElementRef } from '@/lib/utils.js'

let {
  ref = $bindable(null),
  class: className,
  children,
  ...restProps
}: WithElementRef<HTMLAttributes<HTMLTableRowElement>> = $props()
</script>

<tr
  bind:this={ref}
  data-slot="table-row"
  class={cn(
    'hover:bg-primary/5 data-[state=selected]:bg-secondary-container border-b transition-colors last:border-0 has-aria-expanded:bg-secondary-container',
    className,
  )}
  {...restProps}
>
  {@render children?.()}
</tr>
