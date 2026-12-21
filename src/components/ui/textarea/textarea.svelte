<script lang="ts">
import type { HTMLTextareaAttributes } from 'svelte/elements'
import { cn, type WithElementRef, type WithoutChildren } from '@/lib/utils.js'

let {
  ref = $bindable(null),
  value = $bindable(),
  class: className,
  'data-slot': dataSlot = 'textarea',
  ...restProps
}: WithoutChildren<WithElementRef<HTMLTextareaAttributes>> = $props()
</script>

<textarea
  bind:this={ref}
  data-slot={dataSlot}
  class={cn(
    'border-input aria-invalid:border-destructive disabled:bg-input/50 rounded-[4px] border bg-transparent px-3 py-2 text-sm transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary aria-invalid:outline-destructive flex field-sizing-content min-h-16 w-full disabled:cursor-not-allowed disabled:opacity-50',
    className,
  )}
  bind:value
  {...restProps}
></textarea>
