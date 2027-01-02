<script lang="ts">
import type { Snippet } from 'svelte'
import { cn } from '@/lib/utils'

interface FabAction {
  label: string
  onclick: () => void
  content: Snippet
  variant?: 'accent' | 'tonal'
}

interface Props {
  actions: FabAction[]
  hidden?: boolean
}

let { actions, hidden = false }: Props = $props()

const BUTTON_CLASSES = {
  accent:
    'fab-accent flex size-[68px] items-center justify-center rounded-[20px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-95',
  tonal:
    'flex size-14 items-center justify-center rounded-[16px] bg-primary-container text-on-primary-container shadow-[var(--m3-elevation-2)] transition-[transform,background-color] hover:bg-primary-container/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-95',
}
</script>

<div
  class={cn(
    'fixed right-4 bottom-[calc(5.625rem+env(safe-area-inset-bottom))] z-30 origin-bottom-right transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none lg:bottom-6',
    actions.length > 1 && 'flex flex-col items-center gap-2.5',
    hidden && 'translate-y-4 scale-90 pointer-events-none opacity-0',
  )}
>
  {#each actions as action (action.label)}
    <button
      type="button"
      aria-label={action.label}
      title={action.label}
      class={BUTTON_CLASSES[action.variant ?? 'accent']}
      onclick={action.onclick}
    >
      {@render action.content()}
    </button>
  {/each}
</div>
