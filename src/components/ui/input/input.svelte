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
      'border-input aria-invalid:border-destructive disabled:bg-input/50 h-[var(--control-h)] w-full min-w-0 rounded-[4px] border bg-transparent px-3 py-1 text-sm transition-colors outline-none placeholder:text-muted-foreground file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground focus-visible:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary aria-invalid:outline-destructive disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50',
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
      'border-input aria-invalid:border-destructive disabled:bg-input/50 h-[var(--control-h)] w-full min-w-0 rounded-[4px] border bg-transparent px-3 py-1 text-sm transition-colors outline-none placeholder:text-muted-foreground file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground focus-visible:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary aria-invalid:outline-destructive disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50',
      className,
    )}
    {type}
    bind:value
    {...restProps}
  >
{/if}
