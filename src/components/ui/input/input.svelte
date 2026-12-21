<script lang="ts">
import type { HTMLInputAttributes, HTMLInputTypeAttribute } from 'svelte/elements'
import { cn, type WithElementRef } from '@/lib/utils.js'

type InputType = Exclude<HTMLInputTypeAttribute, 'file'>

type Props = WithElementRef<
  Omit<HTMLInputAttributes, 'type'> &
    ({ type: 'file'; files?: FileList | null } | { type?: InputType; files?: undefined })
>

let {
  ref = $bindable(null),
  value = $bindable(),
  type,
  files = $bindable(),
  class: className,
  'data-slot': dataSlot = 'input',
  ...restProps
}: Props = $props()
</script>

{#if type === 'file'}
  <input
    bind:this={ref}
    data-slot={dataSlot}
    class={cn(
      'h-[var(--control-h)] w-full min-w-0 rounded-[10px] border-0 bg-surface-container-high px-3.5 py-1 text-[15px] transition-shadow outline-none placeholder:text-muted-foreground file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground focus-visible:ring-2 focus-visible:ring-primary/50 aria-invalid:ring-2 aria-invalid:ring-destructive/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-40',
      className,
    )}
    type="file"
    bind:files
    bind:value
    {...restProps}
  >
{:else}
  <input
    bind:this={ref}
    data-slot={dataSlot}
    class={cn(
      'h-[var(--control-h)] w-full min-w-0 rounded-[10px] border-0 bg-surface-container-high px-3.5 py-1 text-[15px] transition-shadow outline-none placeholder:text-muted-foreground file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground focus-visible:ring-2 focus-visible:ring-primary/50 aria-invalid:ring-2 aria-invalid:ring-destructive/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-40',
      className,
    )}
    {type}
    bind:value
    {...restProps}
  >
{/if}
