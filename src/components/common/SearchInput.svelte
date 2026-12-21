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
    'flex h-11 items-center gap-2.5 rounded-full bg-surface-container-high px-3.5 transition-shadow focus-within:ring-2 focus-within:ring-primary/35',
    className,
  )}
>
  <HugeiconsIcon icon={Search01Icon} size={18} class="size-[18px] shrink-0 text-muted-foreground" />
  <input
    class="min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-muted-foreground"
    {...rest}
  >
</div>
