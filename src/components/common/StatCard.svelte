<script lang="ts">
import type { Snippet } from 'svelte'
import { cn } from '@/lib/utils'

interface Props {
  label: string
  value: string
  icon?: Snippet
  valueClass?: string
  class?: string
}

let { label, value, icon, valueClass, class: className }: Props = $props()
</script>

<div class={cn('panel space-y-1.5 p-3.5 sm:p-4', className)}>
  <div class="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
    {@render icon?.()}
    {label}
  </div>
  <div
    class={cn(
      'font-mono text-[20px] font-medium tracking-[-0.02em] whitespace-nowrap text-foreground tabular-nums sm:text-[22px]',
      valueClass,
    )}
  >
    {value}
  </div>
</div>
