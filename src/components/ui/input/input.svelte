<script lang="ts">
import type { HTMLInputAttributes } from 'svelte/elements'
import { cn, type WithElementRef } from '@/lib/utils.js'

type Props = WithElementRef<HTMLInputAttributes>

let {
  ref = $bindable(null),
  value = $bindable(),
  class: className,
  'data-slot': dataSlot = 'input',
  ...restProps
}: Props = $props()
</script>

<input
  bind:this={ref}
  data-slot={dataSlot}
  class={cn(
    'h-[var(--control-h)] w-full min-w-0 rounded-[10px] border-0 bg-surface-container-high px-3.5 py-1 text-[16px] sm:text-[15px] outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary/50 aria-invalid:ring-2 aria-invalid:ring-destructive/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-40',
    className,
  )}
  bind:value
  {...restProps}
>
