<script lang="ts">
import type { Snippet } from 'svelte'
import { cn } from '@/lib/utils'

interface Props {
  title: string
  description?: string
  actions?: Snippet
  actionsClass?: string
}

let { title, description, actions, actionsClass }: Props = $props()
</script>

<div class="flex flex-wrap items-start justify-between gap-x-3 gap-y-2 sm:items-center">
  <div class="min-w-0">
    <h1 class="text-[20px] leading-tight font-semibold text-foreground">{title}</h1>
    {#if description}
      <p class="text-xs text-muted-foreground">{description}</p>
    {/if}
  </div>
  {#if actions}
    <div class={cn('page-header-actions flex shrink-0 items-center gap-1', actionsClass)}>
      {@render actions()}
    </div>
  {/if}
</div>
