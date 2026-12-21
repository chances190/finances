<script lang="ts">
import type { Snippet } from 'svelte'
import { cn } from '@/lib/utils'

interface Option {
  value: string
  label: string
  icon?: Snippet
}

interface Props {
  options: Option[]
  value: string
  onValueChange: (value: string) => void
  class?: string
  'aria-label'?: string
}

let { options, value, onValueChange, class: className, 'aria-label': ariaLabel }: Props = $props()

let group = $state<HTMLDivElement | null>(null)
const selectedIndex = $derived(options.findIndex((option) => option.value === value))

function handleKeydown(event: KeyboardEvent) {
  const current = selectedIndex >= 0 ? selectedIndex : 0
  let next = current
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (current + 1) % options.length
  else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
    next = (current - 1 + options.length) % options.length
  } else if (event.key === 'Home') next = 0
  else if (event.key === 'End') next = options.length - 1
  else return
  event.preventDefault()
  onValueChange(options[next].value)
  requestAnimationFrame(() => {
    group?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[next]?.focus()
  })
}
</script>

<div
  bind:this={group}
  role="radiogroup"
  aria-label={ariaLabel}
  tabindex={-1}
  onkeydown={handleKeydown}
  class={cn(
    'inline-flex items-center rounded-full border border-outline bg-transparent p-0.5',
    className,
  )}
>
  {#each options as option, index (option.value)}
    {@const selected = option.value === value}
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      tabindex={index === Math.max(selectedIndex, 0) ? 0 : -1}
      onclick={() => onValueChange(option.value)}
      class={cn(
        'flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-9 sm:px-3 sm:text-xs',
        selected
          ? 'bg-secondary text-secondary-foreground font-semibold'
          : 'text-muted-foreground hover:bg-primary/8 hover:text-foreground',
      )}
    >
      {@render option.icon?.()}
      {option.label}
    </button>
  {/each}
</div>
