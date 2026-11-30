<script lang="ts">
import { Search01Icon } from '@hugeicons/core-free-icons'
import type { HTMLInputAttributes } from 'svelte/elements'
import HugeiconsIcon from '@/components/common/Icon.svelte'
import { cn } from '@/lib/utils'

interface Props extends HTMLInputAttributes {}

let { class: className, ...rest }: Props = $props()
</script>

<div
  class={cn(
    'flex items-center gap-2 rounded-[calc(var(--radius)*0.9)] border border-input bg-card px-2.5 py-[9px] sm:py-[7px]',
    className,
  )}
>
  <HugeiconsIcon icon={Search01Icon} size={16} class="size-4 shrink-0 text-muted-foreground" />
  <input
    class="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground sm:text-xs"
    {...rest}
  >
</div>
