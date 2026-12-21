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
    'rounded-[10px] border-0 bg-surface-container-high px-3.5 py-2 text-[15px] transition-shadow outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary/50 aria-invalid:ring-2 aria-invalid:ring-destructive/50 flex field-sizing-content min-h-16 w-full disabled:cursor-not-allowed disabled:opacity-40',
    className,
  )}
  bind:value
  {...restProps}
></textarea>
