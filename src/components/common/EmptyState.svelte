<script lang="ts">
import { Button } from '@/components/ui/button'

interface Props {
  message: string
  hint?: string
  variant?: 'block' | 'cell'
  action?: { label: string; onClick: () => void }
}

let { message, hint, variant = 'block', action }: Props = $props()
</script>

{#if variant === 'cell'}
  <div class="flex flex-col items-center gap-3 py-8 text-center">
    <div class="space-y-1">
      <p class="text-muted-foreground">{message}</p>
      {#if hint}
        <p class="text-xs text-muted-foreground">{hint}</p>
      {/if}
    </div>
    {#if action}
      <Button variant="outline" onclick={action.onClick}>{action.label}</Button>
    {/if}
  </div>
{:else}
  <div class="flex min-h-64 flex-col items-center justify-center gap-3 text-center">
    <div class="space-y-1">
      <p class="text-sm text-muted-foreground">{message}</p>
      {#if hint}
        <p class="text-xs text-muted-foreground">{hint}</p>
      {/if}
    </div>
    {#if action}
      <Button variant="outline" onclick={action.onClick}>{action.label}</Button>
    {/if}
  </div>
{/if}
