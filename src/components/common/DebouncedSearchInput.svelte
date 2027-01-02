<script lang="ts">
import { Search01Icon } from '@hugeicons/core-free-icons'
import { onDestroy, untrack } from 'svelte'
import type { HTMLInputAttributes } from 'svelte/elements'
import HugeiconsIcon from '@/components/common/Icon.svelte'
import { cn } from '@/lib/utils'

type Props = Omit<HTMLInputAttributes, 'value' | 'oninput'> & {
  value: string
  onCommit: (value: string) => void
  delay?: number
}

let { value, onCommit, delay = 150, class: className, ...rest }: Props = $props()

let current = $state(untrack(() => value))
let committed = untrack(() => value)
let timer: ReturnType<typeof setTimeout> | null = null

$effect(() => {
  if (value === committed) return
  committed = value
  current = value
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
})

function handleInput(event: Event) {
  current = (event.currentTarget as HTMLInputElement).value
  if (timer) clearTimeout(timer)
  const next = current
  timer = setTimeout(() => {
    timer = null
    committed = next
    onCommit(next)
  }, delay)
}

onDestroy(() => {
  if (timer) clearTimeout(timer)
})
</script>

<div
  class={cn(
    'flex h-11 items-center gap-2.5 rounded-full bg-surface-container-high px-3.5 focus-within:ring-2 focus-within:ring-primary/35',
    className,
  )}
>
  <HugeiconsIcon icon={Search01Icon} size={18} class="size-[18px] shrink-0 text-muted-foreground" />
  <input
    class="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground sm:text-[13px]"
    {...rest}
    value={current}
    oninput={handleInput}
  >
</div>
