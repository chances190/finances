<script lang="ts">
import { Delete02Icon, Redo02Icon, Undo02Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/svelte'
import ConfirmDialog from '@/components/common/ConfirmDialog.svelte'
import { Button } from '@/components/ui/button'
import { finance } from '@/lib/stores/finance.svelte'

interface Props {
  heading?: string
}

let { heading = 'History' }: Props = $props()

const financeState = $derived(finance.state)
let showClearConfirm = $state(false)
</script>

<div>
  <div class="mb-2 flex items-center justify-between">
    <h2 class="flex items-center gap-1 text-lg font-semibold text-foreground">{heading}</h2>
    <div class="flex gap-2">
      <Button
        variant="ghost"
        size="xs"
        onclick={() => finance.dispatch({ type: 'REDO' })}
        disabled={financeState.redoStack.length === 0}
        aria-label="Redo"
      >
        <HugeiconsIcon icon={Redo02Icon} size={16} /> Redo
      </Button>
      {#if financeState.auditLog.length > 0}
        <Button
          variant="ghost"
          size="xs"
          class="text-destructive hover:text-destructive"
          onclick={() => {
            showClearConfirm = true
          }}
          aria-label="Clear history"
        >
          <HugeiconsIcon icon={Delete02Icon} size={16} /> Clear
        </Button>
      {/if}
    </div>
  </div>

  <p class="mb-2 text-[10px] text-muted-foreground">Tip: Ctrl+Z to undo, Ctrl+Shift+Z to redo</p>

  {#if financeState.auditLog.length === 0}
    <p class="py-4 text-center text-xs text-muted-foreground">
      No actions recorded yet. Actions are recorded when you add, edit, or delete transactions and
      budgets.
    </p>
  {:else}
    <div class="max-h-48 space-y-1 overflow-y-auto">
      {#each financeState.auditLog as entry (entry.id)}
        <div
          class="flex items-center justify-between rounded-md px-2 py-1.5 text-xs hover:bg-muted"
        >
          <div class="min-w-0 flex-1">
            <span class="block truncate">{entry.description}</span>
            <span class="text-[10px] text-muted-foreground">
              {new Date(entry.timestamp).toLocaleString()}
            </span>
          </div>
          <Button
            variant="ghost"
            size="xs"
            onclick={() => finance.dispatch({ type: 'UNDO', payload: entry.id })}
            aria-label="Undo this action"
          >
            <HugeiconsIcon icon={Undo02Icon} size={16} /> Undo
          </Button>
        </div>
      {/each}
    </div>
  {/if}

  {#if showClearConfirm}
    <ConfirmDialog
      open
      title="Clear action history?"
      message="This removes the history used to undo past actions. It does not change transactions or budgets."
      confirmLabel="Clear history"
      onConfirm={() => finance.dispatch({ type: 'CLEAR_AUDIT' })}
      onOpenChange={(open) => {
        if (!open) showClearConfirm = false
      }}
    />
  {/if}
</div>
